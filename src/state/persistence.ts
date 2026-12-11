import { RECIPES } from "../data/recipes";
import { INGREDIENTS, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { DexEntry, DexState } from "./dex";
import type { QualityStars } from "../logic/scoring";
import { isNewMissionBest } from "../logic/missionScoring";
import type { InventoryState } from "./inventory";
import { isTechniqueId, KNOWN_TECHNIQUE_IDS } from "../data/techniques";
import type { DinnerMissionRecord } from "../mission/dinner/dinnerSettlement";
import {
  EMPTY_DINNER_MISSION_RECORDS_STATE,
  isDinnerMissionRecordBlocked,
  mergeDinnerMissionRecordsForWrite,
  parseDinnerMissionRecords,
  type DinnerMissionRecordsState,
} from "./dinnerMissionRecordsSave";
import { SAVE_ID_PATTERN } from "./saveIdGrammar";
import {
  EMPTY_SHOP_PROGRESS,
  isDefaultShopProgress,
  mergeShopProgress,
  sameShopProgress,
  sanitizeShopProgress,
  shopProgressForWrite,
  type ShopProgressState,
} from "../logic/progression/shopProgress";
import {
  PENDING_ROUND_KEY,
  PENDING_ROUND_MAX_BYTES,
  canonicalJson,
  pendingRoundByteLength,
  readStoredPendingRound,
  type PendingRound,
  type StoredPendingRound,
} from "./pendingRound";
import {
  ORDER_BOARD_SAVE_KEY,
  sameStoredOrderBoard,
  sanitizeStoredOrderBoard,
  serializeOrderBoard,
  type OrderBoard,
} from "./orderBoard";
import { classifyStoredSave } from "./saveRootClassification";
import { MAX_QUARANTINE_RAW_LENGTH, quarantineRaw } from "./saveQuarantine";
import { ABSENT_REPORT } from "./save/m2SaveCommon";
import { noteM2ReadReports, noteWriteAttemptLength, type M2DiagnosticsReports, type M2ReadReports } from "./saveDiagnostics";
import {
  normalizeRegularsSave,
  readRegularsSave,
  REGULARS_SAVE_KEY,
  regularsForWrite,
  isDefaultRegularsSave,
  mergeRegularsSave,
  sameRegularsSave,
  EMPTY_REGULARS_SAVE,
  type RegularsSaveState,
} from "./save/regularsSave";
import {
  DEFAULT_SHOP_GROWTH_SAVE,
  isDefaultShopGrowthSave,
  mergeShopGrowthSave,
  normalizeShopGrowthSave,
  readShopGrowthSave,
  sameShopGrowthSave,
  SHOP_GROWTH_SAVE_KEY,
  shopGrowthForWrite,
  type ShopGrowthSaveState,
} from "./save/shopGrowthSave";
import {
  ADVANCED_ORDERS_SAVE_KEY,
  advancedOrdersForWrite,
  EMPTY_ADVANCED_ORDERS_SAVE,
  isDefaultAdvancedOrdersSave,
  mergeAdvancedOrdersSave,
  normalizeAdvancedOrdersSave,
  readAdvancedOrdersSave,
  sameAdvancedOrdersSave,
  type AdvancedOrdersSaveState,
} from "./save/advancedOrdersSave";
import {
  DEFAULT_WEEKLY_REWARDS_SAVE,
  isDefaultWeeklyRewardsSave,
  mergeWeeklyRewardsSave,
  normalizeWeeklyRewardsSave,
  readWeeklyRewardsSave,
  sameWeeklyRewardsSave,
  WEEKLY_REWARDS_SAVE_KEY,
  weeklyRewardsForWrite,
  type WeeklyRewardsSaveState,
} from "./save/weeklyRewardsSave";
import {
  EMPTY_SHOP_SETUP_SAVE,
  isDefaultShopSetupSave,
  mergeShopSetupSave,
  normalizeShopSetupSave,
  readShopSetupSave,
  sameShopSetupSave,
  SHOP_SETUP_SAVE_KEY,
  shopSetupForWrite,
  type ShopSetupSaveState,
} from "./save/shopSetupSave";
import {
  beginSaveSession,
  checkSaveSession,
  getSaveSession,
  noteSaveReset,
  noteSaveWritten,
  REPLACED_SAVE_SENTINEL,
} from "./saveSession";
import {
  emptyResearchExclusions,
  isEmptyResearchExclusions,
  sameResearchExclusions,
  sanitizeResearchExclusions,
  unionResearchExclusions,
  type ResearchExclusions,
} from "./researchExclusions";

/**
 * Minimal cross-reload persistence (Phase 3C-2, see
 * docs/design/PIZZA_GAME_PROGRESSION_SSOT.md section 14-15). Only progression survives a
 * reload -- the round in progress (ORDER/PREPARE/BAKE/RESULT) never does, so `GameState`
 * itself is never serialized here. `PersistentSaveV1` is its own independent shape so the
 * save schema can evolve without being coupled to runtime state types.
 *
 * Scope through Phase 3C-2: only `dex` (BEST quality + timesMade per recipe) was ever
 * written or read back into gameplay. `pitzBalance` / `ownedIngredientIds` / `missionBest`
 * existed on the schema (per SSOT section 14's future fields) purely so later phases
 * wouldn't need another migration to add them.
 *
 * Phase 3C-3 starts actually *reading* `ownedIngredientIds` into gameplay (see
 * src/state/progression.ts and gameReducer.ts's `nextOrderState`) to derive ingredient
 * state and recipe availability. Nothing here writes non-default values for it yet though
 * -- there is no purchase flow in this phase, so every save's `ownedIngredientIds` is still
 * always exactly the Starter Set (this schema doesn't need a version bump for that: the
 * shape hasn't changed, only how a downstream consumer uses one already-reserved field).
 *
 * Phase 3C-4 (Lunch Rush) is the first phase to actually read/write `missionBest`: one
 * entry per mission id (currently just `LUNCH_RUSH_MISSION_ID`, see
 * src/mission/lunchRush.ts), each a monotonic (never-decreasing) Mission Score BEST -- same
 * "BEST never goes down" rule Dex BEST already follows. No schema/version bump needed here
 * either: the field's shape (a record keyed by mission id) was already reserved, this phase
 * just starts actually validating and using its contents.
 *
 * Phase 3C-5 (Pitz + Shop) is the first phase to actually read/write `pitzBalance`, and the
 * first to write non-default `ownedIngredientIds` (via a purchase). Both live on `GameState`
 * now (see src/state/gameReducer.ts) alongside `dex`, so `persistProgress` below is the one
 * canonical write path for all three of GameState's own persisted fields together -- it reads
 * the current save once and patches `dex`/`pitzBalance`/`ownedIngredientIds` in a single
 * merge, so a Pitz-balance or ingredient-ownership change can never accidentally clobber
 * `missionBest` (owned separately by `persistMissionBest`/`loadMissionBest`, Mission run state
 * living outside GameState entirely) or vice versa. `persistDex` is kept as its own function
 * (and still fully tested) for any caller that only ever touches Dex, but App.tsx itself calls
 * `persistProgress` for every GameState-driven save since Phase 3C-5.
 *
 * Save v2 / Inventory E0 (see docs/reports/TETO_SAVE-V2_INVENTORY_Fresh-Audit.md sec. 4) bumps
 * `schemaVersion` to `2` and adds `inventory: Record<string, number>` (ingredientId -> stock),
 * the persisted field InventoryState (E1) will read. E0 itself only extends the storage layer:
 * `migrateV1toV2` is a standalone, deterministic step that carries every existing v1 field
 * through unchanged and backfills `inventory` for already-purchased ingredients (never zeroed --
 * see `DEFAULT_MIGRATION_RESTOCK_QTY` below); a v2 save is simply re-validated field-by-field,
 * same tier-2 behavior v1 already had. No `GameState`/reducer/UI reads `inventory` yet -- that is
 * E1's job. `PersistentSaveV1` is kept as its own type (still used by `migrateV1toV2` and by
 * tests that seed a raw legacy save) rather than folded into `PersistentSaveV2`.
 */

/**
 * Preview deployments (perusonao/teto-pizza-game-preview) share the production app's
 * `perusonao.github.io` origin -- only the path differs -- and `localStorage` is scoped by
 * origin, not path, so a preview build reading/writing the production key would silently
 * mix a reviewer's real save with whatever a preview round leaves behind. `VITE_PREVIEW_MODE`
 * is set only by the preview build pipeline (never by the production `vite build`, which
 * leaves it unset), so this never changes production's key and needs no schema/version bump
 * -- `PersistentSaveV1`'s shape is identical either way, just stored under a different key.
 */
export const SAVE_STORAGE_KEY = import.meta.env.VITE_PREVIEW_MODE
  ? "teto-pizza-preview-save-v1"
  : "teto-pizza-save-v1";
const CURRENT_SCHEMA_VERSION = 2;

/**
 * Migration backfill quantity for an already-purchased finite-stock ingredient (Save v2
 * Inventory Fresh Audit sec. 4/6 -- the audit deliberately left this exact value as an
 * implementation decision). Chosen as the smallest defensible nonzero value: `onion` is
 * today's only ingredient with an `unlockCondition` (src/data/ingredients.ts), and its one
 * consuming recipe, `fugazza`, requires `minCount: 4` (src/data/recipes.ts). A smaller
 * backfill (e.g. 1) would migrate an existing purchaser of `onion` into a save that still
 * technically "owns" it but can never place enough for a fully on-recipe Fugazza -- exactly
 * the kind of one-purchase-later dead end the audit requires E0 to avoid. 4 is the smallest
 * quantity that lets that one real recipe be prepared at its designed quantity immediately
 * after migration, with no economy/balance judgment beyond matching existing data.
 */
export const DEFAULT_MIGRATION_RESTOCK_QTY = 4;

export interface PersistentSaveV1 {
  schemaVersion: 1;
  dex: DexEntry[];
  /** Pitz balance (Phase 3C-5, SSOT section 3). Earned via `CLAIM_MISSION_REWARD` (a
   *  completed Lunch Rush run), spent via `PURCHASE_INGREDIENT`. Free play never changes
   *  this. Always a non-negative number -- see `sanitizePitzBalance` below. */
  pitzBalance: number;
  /** Canonical OWNED ingredient ids (Phase 3C-3+, SSOT section 6). Always a superset of the
   *  Starter Set (SSOT section 5: all 13 existing ingredients are OWNED unconditionally --
   *  see `sanitizeOwnedIngredientIds` below, which backfills them unconditionally on every
   *  load). Grows only via a successful purchase (Phase 3C-5, `PURCHASE_INGREDIENT`) -- an
   *  ingredient is never removed once added (SSOT section 9: purchases are permanent). */
  ownedIngredientIds: string[];
  /** Mission Score BEST per mission id (Phase 3C-4, SSOT section 11). Keyed by mission id
   *  (e.g. `{ "lunch-rush": 742 }`, see `LUNCH_RUSH_MISSION_ID` in src/mission/lunchRush.ts)
   *  rather than a single flat number so future missions never collide with each other's
   *  BEST. Absent keys read back as 0 BEST (`loadMissionBest`) -- never negative, never
   *  written except through `persistMissionBest`'s monotonic ("never goes down") write. */
  missionBest: Record<string, number>;
}

/**
 * Save v2 (E0, see docs/reports/TETO_SAVE-V2_INVENTORY_Fresh-Audit.md sec. 4/5). Same four
 * fields as v1, unchanged in shape and meaning, plus `inventory`. `inventory` is a partial
 * `ingredientId -> stock` map for finite-stock ingredients only -- an ingredient with no
 * `unlockCondition` (every current Starter ingredient) is unconditionally unlimited and must
 * never appear as a key here (`sanitizeInventory` strips it even if present in raw storage);
 * an absent id for a purchasable ingredient reads back as 0 stock, matching how an absent
 * `ownedIngredientIds` entry already reads back as not-owned.
 */
export interface PersistentSaveV2 {
  schemaVersion: 2;
  dex: DexEntry[];
  pitzBalance: number;
  ownedIngredientIds: string[];
  missionBest: Record<string, number>;
  inventory: Record<string, number>;
  /** Economy & Progression 1.0 EP4: the exactly-once Starter Grant ledger
   *  (../state/starterStock.ts's `applyStarterGrants`) -- every recipe id whose free Starter
   *  Stock has ever been credited. Added to v2's shape without a schema/version bump (the EP4
   *  task's own instruction against an unnecessary bump): exactly the same "reserve the field,
   *  tolerate its absence as empty" pattern `ownedIngredientIds`/`pitzBalance`/`missionBest`
   *  already went through when Phase 3C-2 first reserved *their* shape ahead of any phase that
   *  actually wrote non-default values into them. An absent/malformed value here (every save
   *  from before this field existed, including a migrated v1 save) reads back as `[]` --
   *  deliberately *not* "every currently-unlocked recipe was already granted," since "unlocked"
   *  and "claimed" are two separate concepts (see `starterStock.ts`'s own doc comment) --  which
   *  is exactly what lets App.tsx's load-time `applyStarterGrants` catch-up call correctly
   *  backfill Starter Stock for an existing player's already-unlocked recipes exactly once, the
   *  first time this build loads their save (see the EP4 Result report's migration section). */
  starterGrantClaimedRecipeIds: string[];
  /** Progression 2.0 W1 Integration I4b-2 (REC-04 OD-REC04-1, see
   *  docs/reports/TETO_PROGRESS2_W1_I4B_Fresh-Audit.md §3 H): every material the Discovery Ladder
   *  (../logic/discoveryLadder.ts) has ever unlocked for the Shop. An entitlement ledger -- an id,
   *  once written, is never removed, so a later wave that regenerates the ladder can never
   *  re-lock a material (`resolveMaterialUnlocks` unions this list). Unlocking grants no stock:
   *  `inventory` and `ownedIngredientIds` are untouched by it (OD-REC04-2). Added to v2 without a
   *  schema bump, exactly like `starterGrantClaimedRecipeIds`: an absent/malformed value (every
   *  save written before this field existed, a migrated v1 save) reads back as `[]`, and the
   *  load-time ladder resolution re-derives it from Dex. Known ids are validated here (known,
   *  non-starter ingredient); a well-formed id this build does not know is kept in storage by the
   *  I0 forward-compat merge (`writeSave`), never dropped. */
  unlockedForShopIngredientIds: string[];
  /** Discovery Hint Economy 1.0 (Issue #232, HE-1, OD-HE-3/4): `recipeId -> highest purchased
   *  hint level`. A ledger -- a level only ever goes up (`persistProgress` merges with `max`), and
   *  an entry stays after its recipe is discovered. The stored number is a hint *level*, never a
   *  step index, and is kept as written: gameplay clamps it to the recipe's own max level when it
   *  reads it, so a level a later build adds stays valid here. Added to v2 without a schema bump,
   *  like the two ledgers above: an absent/malformed value reads back as `{}` (nothing bought --
   *  Discovery Hint 2.0's free reveals were session-only, so there is nothing to migrate). A
   *  well-formed id this build does not know is kept in storage by `writeSave`, never dropped. */
  discoveryHintPurchases: Record<string, number>;
  /** Discovery Hint 3.0 (Issue #238, H3-2): the Selectable Hint fact ledger, `recipeId -> fact ids`
   *  bought under Hint 3.0 (H3-1 stable ids, e.g. `ing:mozzarella`). A ledger like the ones above:
   *  merged per recipe as a set **union**, never lowered or removed except by `resetSave`. Added to
   *  v2 without a schema bump (H3-2 Result Report §4): an absent/malformed value reads back as `{}`.
   *  Every well-formed fact id is kept as written, including kinds this build cannot use yet
   *  (`tech:`, `finish:`...) -- gameplay ignores them, storage never drops them. A well-formed
   *  recipe id this build does not know is kept in storage by `writeSave`. `discoveryHintPurchases`
   *  stays the read-only legacy authority (Hint Economy 1.0 levels); nothing here rewrites it. */
  discoveryHintFacts: Record<string, string[]>;
  /** Cooking Techniques 1.0 TQ-1A (Issue #262): the ledger of discovered cooking techniques
   *  (../data/techniques.ts ids, e.g. `no-sauce`). Added to v2 without a schema bump, exactly like
   *  the ledgers above: an absent/malformed value reads back as `[]`. A ledger -- merged as a
   *  union, never lowered or removed except by `resetSave` (Full Game Reset). Known ids are kept
   *  once each in first-seen order (at most `MAX_TECHNIQUE_LEDGER_SIZE`); a well-formed id this
   *  build does not know (a technique a newer build added) is kept in storage by `writeSave`
   *  (after the known ids, within the same `MAX_TECHNIQUE_LEDGER_SIZE` cap -- far above the
   *  registry's size) and never read by gameplay. Unwired in TQ-1A: nothing writes it yet. */
  discoveredTechniqueIds: string[];
  /** Dinner Mission DM-4-2 (Issue #274): the *parsed* per-mission records
   *  (./dinnerMissionRecordsSave.ts) -- readable records plus the missions whose stored record is
   *  broken (fail-closed: blocked, never rewritten). In storage the data lives under the top-level
   *  key `dinnerMissionRecords` as `{ [missionId]: DinnerMissionRecord }` (save v2, no schema bump).
   *  This in-memory field deliberately has a DIFFERENT name: it is never stored (`writeSave` drops
   *  it and merges `records` into whatever storage holds), so a fixture that serializes a whole
   *  `PersistentSaveV2` can never write this state where the records belong. Absent key (every
   *  earlier save) reads as empty; a save that never had a record is written without the key. */
  dinnerMissionRecordsState: DinnerMissionRecordsState;
  /** Research 2.0 Phase 2 (OD-R1-2): the additive negative ledger `recipeId -> bare ingredient ids` the player was
   *  actually SHOWN as NEGATIVE (./researchExclusions.ts; INV-B1). Top-level key `researchExclusions`, save v2, no
   *  schema bump. Merged per recipe as a set union, never lowered or removed except by `resetSave`. Holds KNOWN recipe
   *  ids only in memory (what gameplay reads); a well-formed recipe id this build does not know is kept in storage by
   *  `writeSave`. An EMPTY ledger is never written: the key is absent until the first exclusion is stored (and stays
   *  absent for a save that never had one). It is never a Hint fact (INV-B9). */
  researchExclusions: Record<string, string[]>;
  /** B案再構成 Phase 1b (Issue #901, design §3.3): the shop model's state (../logic/progression/shopProgress.ts). Top-level
   *  key `shopProgress`, save v2, no schema bump. OPTIONAL in memory: absent exactly when the stored save has no readable
   *  `shopProgress` object (every save today), so such a save loads as the very same object it always did; readers use
   *  `save.shopProgress ?? EMPTY_SHOP_PROGRESS`. A default state is never written (the key is not created by a legacy
   *  session). Merged on write: reputation max, granted recipes union; unknown sub-keys, well-formed unknown recipe ids
   *  and a non-object value a newer build stored are all kept. No migration of older saves (pre-release: Owner 2026-11-26). */
  shopProgress?: ShopProgressState;
  /** 注文ボード（Owner 2026-11-29, ./orderBoard.ts）: the shop model's board -- its orders, their conditions and the draw state
   *  (`nextSeq`). Top-level key `orderBoard`, save v2, no schema bump. OPTIONAL in memory: present only when the stored value
   *  reads (fail-soft: a missing / non-object / other-version value reads as absent, so the board is drawn afresh; a broken
   *  order inside it is dropped and refilled). Latest wins on write -- not a ledger -- and a write that does not carry a board
   *  leaves the stored value (any shape) as it is. Kept so a reload cannot redraw the board (there is no manual reroll). */
  orderBoard?: OrderBoard;
  /** M2 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §4.1): the regulars' satisfaction, serve counts, milestone ledger,
   *  board clocks and requests (./save/regularsSave.ts). Top-level key `regulars`, save v2, no schema bump. OPTIONAL in memory:
   *  present only when the stored value reads (absent = every regular at 0, D-18). Merged on write (per customer the larger
   *  `served` wins, milestones union, clocks max); written only from a snapshot that carries it (`ProgressionSnapshot.regulars`).
   *  M2-1: nothing in the game reads or changes it yet. */
  regulars?: RegularsSaveState;
  /** M2 §4.2: the rank reached, the expansion-fee ledger and #1002's records (./save/shopGrowthSave.ts). Top-level key
   *  `shopGrowth`; every value monotonic (max / union). Same optional / write rules as `regulars`. */
  shopGrowth?: ShopGrowthSaveState;
  /** M2 §4.4: the menu / supply selections (./save/shopSetupSave.ts). Top-level key `shopSetup`; the larger `rev` wins per
   *  selection. Same optional / write rules as `regulars`. */
  shopSetup?: ShopSetupSaveState;
  /** Issue #1080 P2 (R-11): the finished weeks already paid for and the newest finished week the server answered for
   *  (./save/weeklyRewardsSave.ts). Top-level key `weeklyRewards`; monotonic (union / max). Same optional / write rules as
   *  `shopGrowth`; read by the weekly-reward claim only (./weeklyRewardCommit.ts). */
  weeklyRewards?: WeeklyRewardsSaveState;
  /** 上級注文 1.0 §10 (docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md): the advanced marks on board orders and the
   *  per-kind counts (./save/advancedOrdersSave.ts). Top-level key `advancedOrders`; `onBoard` latest wins, counts max. Same
   *  optional / write rules as `regulars`. PR-1: nothing in the game reads or changes it yet (`ADVANCED_ORDERS_ENABLED` off). */
  advancedOrders?: AdvancedOrdersSaveState;
}

/** TQ-1A: upper bound of stored technique ids (known + unknown). The registry is far smaller. */
export const MAX_TECHNIQUE_LEDGER_SIZE = 64;

const KNOWN_RECIPE_IDS: readonly string[] = RECIPES.map((r) => r.id);
const KNOWN_INGREDIENT_IDS: readonly string[] = INGREDIENTS.map((i) => i.id);
const STARTER_INGREDIENT_ID_SET: ReadonlySet<string> = new Set(STARTER_INGREDIENT_IDS);

function isKnownRecipeId(value: unknown): value is string {
  return typeof value === "string" && KNOWN_RECIPE_IDS.includes(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isValidBestScore(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

function isValidBestStars(value: unknown): value is QualityStars {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

/**
 * Validates one raw Dex entry from storage. Returns null (skip) instead of throwing, so a
 * single corrupt entry never takes down the rest of an otherwise-valid save -- the
 * alternative (rejecting the whole save on any bad entry) would erase every other recipe's
 * BEST just because of one bad record.
 */
function sanitizeDexEntry(
  raw: unknown,
  isAcceptedRecipeId: (value: unknown) => value is string = isKnownRecipeId,
): DexEntry | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isAcceptedRecipeId(r.recipeId)) return null;
  if (typeof r.discovered !== "boolean") return null;
  if (!isValidBestScore(r.bestScore)) return null;
  if (!isValidBestStars(r.bestStars)) return null;
  if (!isNonNegativeInteger(r.timesMade)) return null;
  return {
    recipeId: r.recipeId,
    discovered: r.discovered,
    bestScore: r.bestScore,
    bestStars: r.bestStars,
    timesMade: r.timesMade,
    // Scoring 3.0 O-12: an unrated entry (made, never rated). Only the exact `true` is read; anything else means rated.
    ...(r.unrated === true ? { unrated: true as const } : {}),
  };
}

function sanitizeDex(raw: unknown): DexEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: DexEntry[] = [];
  for (const item of raw) {
    const entry = sanitizeDexEntry(item);
    if (!entry || seen.has(entry.recipeId)) continue;
    seen.add(entry.recipeId);
    result.push(entry);
  }
  return result;
}

function sanitizePitzBalance(raw: unknown): number {
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : 0;
}

/**
 * Sanitizes the saved owned-ingredient list and unconditionally backfills the Starter Set
 * into it (SSOT section 5: all 13 existing ingredients are OWNED, no exceptions). This
 * covers every way a save could otherwise end up missing one: the field absent entirely (a
 * pre-3C-3 save, or any non-array value), or -- defensively, since nothing in this phase
 * ever writes a save missing them, but a future phase's purchase flow could get this wrong
 * -- an array that's present but simply doesn't list every starter id. Either way, the
 * starter ingredients must never read back as anything other than OWNED.
 *
 * APPEND-ORDER INVARIANT (Discovery Hint 4.0, Owner Decision T1a; pinned by
 * ./persistence.ownedOrder.test.ts): `ownedIngredientIds` is the acquisition order -- the starters
 * (owned together from the start) first, then every later acquisition in the order it happened.
 * - Every writer appends (`purchaseFirstPack`, the starter grant).
 * - This normalization only drops junk, keeps the first occurrence of a duplicate and leads with
 *   the starters; it never sorts.
 * - `writeSave` keeps the stored order, ids this build does not know included, in place, and only
 *   appends new ids (`mergeOwnedOrder`); nothing moves an id earlier OR later.
 * - Catalog rule: the starter set never grows (a new starter would read as owned from time 0).
 * The Deduction Hint privacy guard rebuilds "what was owned when a target became makeable" from
 * this order (../logic/discovery/deductionGuard.ts `makeablePrefix`).
 */
function sanitizeOwnedIngredientIds(raw: unknown): string[] {
  const validKnownIds = Array.isArray(raw)
    ? raw.filter((id): id is string => typeof id === "string" && KNOWN_INGREDIENT_IDS.includes(id))
    : [];
  return Array.from(new Set([...STARTER_INGREDIENT_IDS, ...validKnownIds]));
}

function isValidMissionBestValue(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Number.isInteger(value) && value >= 0;
}

/**
 * Sanitizes the saved Mission BEST record. Phase 3C-2 reserved this field's *shape*
 * (a plain record keyed by mission id) without validating or reading its contents; Phase
 * 3C-4 is the first phase to actually use it, so this is the first real validation of what's
 * inside. Per-key, not all-or-nothing (matches `sanitizeDex`'s per-entry tolerance below): an
 * invalid value under one mission id is simply dropped rather than discarding every other
 * mission's BEST.
 */
function sanitizeMissionBest(raw: unknown): Record<string, number> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidMissionBestValue(value)) result[key] = value;
  }
  return result;
}

/**
 * Sanitizes the saved inventory (Save v2 E0). Per-key tolerant, matching
 * `sanitizeMissionBest`'s style: one bad entry doesn't cost the rest. Two independent gates
 * per entry, both required: the id must be a *known, purchasable* ingredient (in
 * `KNOWN_INGREDIENT_IDS` and NOT in `STARTER_INGREDIENT_ID_SET`), and the value must be a
 * non-negative integer. A Starter ingredient id is dropped here unconditionally even if
 * present in raw storage -- Starter ingredients must never acquire finite stock semantics
 * (Fresh Audit sec. 5/6), so this sanitizer is the enforcement point for that rule on every
 * load, not just on migration.
 */
/**
 * Sanitizes the saved Starter Grant claimed-recipe ledger (EP4). Per-entry tolerant, same style
 * as `sanitizeDex`/`sanitizeMissionBest`: an absent/non-array value or one bad entry never costs
 * the rest of the save. Only a known recipe id is kept (mirrors `sanitizeDex`'s own
 * `isKnownRecipeId` gate), deduplicated -- `applyStarterGrants` itself is written to tolerate a
 * duplicate id in its input array, but there is no reason for one to ever reach storage.
 */
function sanitizeStarterGrantClaimedRecipeIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const id of raw) {
    if (isKnownRecipeId(id)) seen.add(id);
  }
  return Array.from(seen);
}

/** TQ-1A: known technique ids, once each, first-seen order, capped. Anything else is dropped here
 *  (a well-formed unknown id survives in storage through `extractForwardCompatExtras`). */
function sanitizeDiscoveredTechniqueIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen: string[] = [];
  for (const id of raw) {
    if (isTechniqueId(id) && !seen.includes(id)) seen.push(id);
  }
  return seen.slice(0, MAX_TECHNIQUE_LEDGER_SIZE);
}

/**
 * I4b-2: the Shop entitlement ledger (`unlockedForShopIngredientIds`). Keeps each known,
 * non-starter ingredient id once, in first-seen order -- the order material unlocks happened in.
 * A starter is never listed (always unlimited, never for sale); an unknown id is not returned
 * here but survives in storage through `extractForwardCompatExtras`/`writeSave`.
 */
function sanitizeUnlockedForShopIngredientIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const id of raw) {
    if (typeof id !== "string" || !KNOWN_INGREDIENT_IDS.includes(id)) continue;
    if (STARTER_INGREDIENT_ID_SET.has(id)) continue;
    seen.add(id);
  }
  return Array.from(seen);
}

/** A purchased hint level as stored: a positive integer. No upper bound here -- the value is a
 *  level, and a later build may add levels above today's H4 (see `discoveryHintPurchases`). */
function isPurchasedHintLevel(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

/**
 * HE-1: the Discovery Hint purchase ledger. Per-key tolerant like `sanitizeMissionBest`: a known
 * recipe id with a positive integer level is kept, anything else is dropped. An unknown id is not
 * returned here but survives in storage through `extractForwardCompatExtras`/`writeSave`.
 */
function sanitizeDiscoveryHintPurchases(raw: unknown): Record<string, number> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (isKnownRecipeId(id) && isPurchasedHintLevel(value)) result[id] = value;
  }
  return result;
}

/** H3-2: a stored Selectable Hint fact id, any kind: `<kind>:<value>[:<qualifier>]`, lowercase.
 *  Deliberately wider than what H3-1 can use today (`ing:` only), so a fact a later build sells
 *  survives this build's writes; anything else (non-string, hostile, oversized) is dropped. */
const HINT_FACT_ID_PATTERN = /^[a-z][a-z0-9-]{0,15}(?::[a-z0-9][a-z0-9_-]{0,63}){1,2}$/;

/** At most this many fact ids per recipe are kept (far above any recipe's fact count). */
export const MAX_STORED_HINT_FACTS_PER_RECIPE = 64;

/** The well-formed fact ids in `raw`, first occurrence order, deduplicated, capped. */
function sanitizeHintFactIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const value of raw) {
    if (typeof value !== "string" || !HINT_FACT_ID_PATTERN.test(value)) continue;
    seen.add(value);
    if (seen.size >= MAX_STORED_HINT_FACTS_PER_RECIPE) break;
  }
  return [...seen];
}

/** A fresh `recipeId -> fact ids` record with no prototype, so no recipe id (`__proto__`,
 *  `constructor`, ...) can ever reach `Object.prototype`. JSON serialization is unaffected. */
function emptyHintFacts(): Record<string, string[]> {
  return Object.create(null) as Record<string, string[]>;
}

/** H3-2: the Selectable Hint fact ledger, for ids `accept` allows. Empty or malformed entries are
 *  dropped per recipe, never the whole ledger. */
function hintFactsFor(raw: unknown, accept: (id: string) => boolean): Record<string, string[]> {
  const result = emptyHintFacts();
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return result;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!accept(id)) continue;
    const facts = sanitizeHintFactIds(value);
    if (facts.length > 0) result[id] = facts;
  }
  return result;
}

/** H3-2: known recipe ids only (what gameplay reads); unknown ones survive through
 *  `extractForwardCompatExtras`/`writeSave`. */
function sanitizeDiscoveryHintFacts(raw: unknown): Record<string, string[]> {
  return hintFactsFor(raw, isKnownRecipeId);
}

/** Per-recipe set union of two fact ledgers, first ledger's order first. Never removes an id. */
function unionHintFacts(
  a: Readonly<Record<string, readonly string[]>>,
  b: Readonly<Record<string, readonly string[]>>,
): Record<string, string[]> {
  const result = emptyHintFacts();
  for (const source of [a, b]) {
    for (const [id, facts] of Object.entries(source)) {
      const merged = sanitizeHintFactIds([...(result[id] ?? []), ...facts]);
      if (merged.length > 0) result[id] = merged;
    }
  }
  return result;
}

function sameHintFacts(
  a: Readonly<Record<string, readonly string[]>>,
  b: Readonly<Record<string, readonly string[]>>,
): boolean {
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) {
    if (!sameStringSet(a[id] ?? [], b[id] ?? [])) return false;
  }
  return true;
}

function sanitizeInventory(raw: unknown): Record<string, number> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!KNOWN_INGREDIENT_IDS.includes(id)) continue;
    if (STARTER_INGREDIENT_ID_SET.has(id)) continue;
    if (!isNonNegativeInteger(value)) continue;
    result[id] = value;
  }
  return result;
}

/**
 * Grants a nonzero migration restock to every already-purchased (non-Starter, known)
 * ingredient in `ownedIngredientIds`, so a v1->v2 migration can never leave a player who
 * already paid Pitz for an ingredient holding 0 usable stock of it -- that would be a
 * brand-new "bought but can't use it" dead end this feature must not introduce (Fresh Audit
 * sec. 4/6). Starter ingredients are never granted an entry here at all; they stay
 * structurally unlimited regardless of migration. Pure and deterministic: same input always
 * produces the same output.
 */
export function backfillInventoryForMigratedSave(
  ownedIngredientIds: readonly string[],
): Record<string, number> {
  const inventory: Record<string, number> = {};
  for (const id of ownedIngredientIds) {
    if (STARTER_INGREDIENT_ID_SET.has(id)) continue;
    if (!KNOWN_INGREDIENT_IDS.includes(id)) continue;
    inventory[id] = DEFAULT_MIGRATION_RESTOCK_QTY;
  }
  return inventory;
}

/**
 * Standalone, deterministic v1->v2 migration step (Fresh Audit sec. 4). A pure function of
 * its input: `dex`/`pitzBalance`/`ownedIngredientIds`/`missionBest` are carried through
 * verbatim (never reset -- a migration must never look like a progression wipe), and
 * `inventory` is populated via `backfillInventoryForMigratedSave` rather than left empty.
 * Deliberately written as its own independently-callable/testable unit, not inlined into the
 * load pipeline, so a future v2->v3 step can be added the same way without touching this one.
 * Idempotent in the sense that matters here: called twice with the same input, it returns an
 * equal result both times (no `Date.now()`/`Math.random()` anywhere in it). The caller still
 * runs its result through the same per-field sanitizers a direct v2 read goes through
 * (`sanitizeSave` below), so this function only needs to shape the v2 fields -- not validate
 * the contents of a structurally-valid v1 input.
 */
export function migrateV1toV2(v1: PersistentSaveV1): PersistentSaveV2 {
  return {
    schemaVersion: 2,
    dex: v1.dex,
    pitzBalance: v1.pitzBalance,
    ownedIngredientIds: v1.ownedIngredientIds,
    missionBest: v1.missionBest,
    inventory: backfillInventoryForMigratedSave(v1.ownedIngredientIds),
    // EP4's ledger did not exist in v1 -- always empty here. `sanitizeSave`'s own
    // `sanitizeStarterGrantClaimedRecipeIds` call (below) then treats it exactly like any other
    // pre-EP4 v2 save with the field absent: App.tsx's load-time `applyStarterGrants` catch-up is
    // what backfills it correctly on first load, not this migration step.
    starterGrantClaimedRecipeIds: [],
    // I4b-2: the Shop entitlement ledger did not exist in v1 either; the load-time ladder
    // resolution derives it from the migrated Dex.
    unlockedForShopIngredientIds: [],
    // HE-1: hints were free and session-only before Discovery Hint Economy 1.0 -- nothing bought.
    discoveryHintPurchases: {},
    // H3-2: no Selectable Hint facts existed in v1.
    discoveryHintFacts: emptyHintFacts(),
    // TQ-1A: no technique existed in v1.
    discoveredTechniqueIds: [],
    // DM-4-2: Dinner did not exist in v1.
    dinnerMissionRecordsState: EMPTY_DINNER_MISSION_RECORDS_STATE,
    // Research 2.0 Phase 2: no negative ledger existed in v1 (absent key = empty; no migration step).
    researchExclusions: emptyResearchExclusions(),
  };
}

export function createDefaultSave(): PersistentSaveV2 {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    dex: [],
    pitzBalance: 0,
    ownedIngredientIds: [...STARTER_INGREDIENT_IDS],
    missionBest: {},
    inventory: {},
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: [],
    discoveryHintPurchases: {},
    discoveryHintFacts: emptyHintFacts(),
    discoveredTechniqueIds: [],
    dinnerMissionRecordsState: EMPTY_DINNER_MISSION_RECORDS_STATE,
    researchExclusions: emptyResearchExclusions(),
  };
}

/**
 * Tier 2 of the load pipeline (Fresh Audit sec. 4): from a structurally-valid object root,
 * decides whether this is a migratable v1 save, an already-v2 save, or unrecognized, and
 * returns a v2-shaped (not yet per-field sanitized) record -- or null when the root can't be
 * made sense of at all. This is a deliberate, unchanged safety boundary carried over from v1:
 * a build can only migrate backward-known versions forward; an unrecognized `schemaVersion`
 * (root not an object, `dex` not an array under a claimed v1/v2, or any other version number,
 * e.g. a future v3 read by this exact build) has always fallen back to a fresh default, and
 * still does -- v1 or v2 alike, this is erasure-to-default, not a new gap.
 */
function toIntermediateV2(raw: Record<string, unknown>): Record<string, unknown> | null {
  if (raw.schemaVersion === 1) {
    if (!Array.isArray(raw.dex)) return null;
    const v1: PersistentSaveV1 = {
      schemaVersion: 1,
      dex: raw.dex as DexEntry[],
      pitzBalance: raw.pitzBalance as number,
      ownedIngredientIds: Array.isArray(raw.ownedIngredientIds)
        ? (raw.ownedIngredientIds as string[])
        : [],
      missionBest:
        typeof raw.missionBest === "object" && raw.missionBest !== null
          ? (raw.missionBest as Record<string, number>)
          : {},
    };
    return migrateV1toV2(v1) as unknown as Record<string, unknown>;
  }
  if (raw.schemaVersion === 2) {
    if (!Array.isArray(raw.dex)) return null;
    return raw;
  }
  return null;
}

/**
 * Progression 2.0 Phase 3-4B: save forward-compatibility. Every sanitizer above drops an id this
 * build doesn't know -- correct for what gameplay reads (`loadSave`'s result is unchanged), but on
 * its own it meant the next write erased whatever a *newer* build had stored: a recipe/ingredient
 * shipped later (Progression 2.0 content tranches), reached by the player, then a rollback/older
 * build writes once and the Dex entry, the purchase, the stock and the grant ledger entry are gone
 * for good, even after upgrading again. The fields below are therefore read straight from raw
 * storage on every write and carried through verbatim, while never reaching `GameState`:
 *
 * - an id this build does not know, *if it is well-formed*, is kept (Dex entry, owned id,
 *   inventory entry, claimed-ledger id); a known id keeps its existing validation unchanged.
 * - "well-formed" is the only trust given to data this build can't interpret: the id must look
 *   like every catalog id does (lowercase kebab/snake, <=64 chars), a Dex entry must pass the
 *   same field checks a known entry does, and an inventory value must be a non-negative integer.
 *   Anything else (non-string, empty, NaN, negative, wrong shape) is still dropped as corrupt.
 * - a top-level key this build does not know is kept as-is (never read), so a field a newer build
 *   adds without a schema bump -- the EP4 ledger precedent -- also survives an older build's write.
 *
 * Only a recognized root (schemaVersion 1 or 2) contributes anything here: an unrecognized root
 * still falls back to defaults exactly as before (see `toIntermediateV2`).
 */
interface ForwardCompatExtras {
  topLevel: Record<string, unknown>;
  /** #668: the stored Dex entries as written (one per id), valid for this build or not. See `mergeDexForWrite`. */
  dex: StoredDexEntry[];
  ownedIngredientIds: string[];
  /** T1a: the stored owned list in its order, known and forward-compatible unknown ids together. */
  ownedOrder: string[];
  inventory: Record<string, number>;
  starterGrantClaimedRecipeIds: string[];
  unlockedForShopIngredientIds: string[];
  discoveryHintPurchases: Record<string, number>;
  /** H3-2: fact ledgers of well-formed recipe ids this build does not know. */
  discoveryHintFacts: Record<string, string[]>;
  /** TQ-1A: well-formed technique ids this build does not know. */
  discoveredTechniqueIds: string[];
  /** DM-4-2: the stored `dinnerMissionRecords` value, verbatim (`undefined` when absent). The
   *  write merges into it rather than replacing it (./dinnerMissionRecordsSave.ts). */
  dinnerMissionRecordsRaw: unknown;
  /** Research 2.0 Phase 2: the stored ledger's recipe ids this build does not know (well-formed ids, sanitized values). */
  researchExclusions: Record<string, string[]>;
  /** The stored `researchExclusions` value, verbatim, when it is not a plain object (a shape a newer build may use).
   *  Kept only while this build has no exclusion of its own to write. */
  researchExclusionsOpaque: unknown;
  /** B案 Phase 1b: the stored `shopProgress` value, verbatim (`undefined` when absent). The write merges into it. */
  shopProgressRaw: unknown;
  /** M2: the stored `regulars` / `shopGrowth` / `shopSetup` values, verbatim (`undefined` when absent). A write that does not
   *  carry the item puts it back as it is; one that does merges into it (./save/*Save.ts `*ForWrite`). */
  regularsRaw: unknown;
  shopGrowthRaw: unknown;
  shopSetupRaw: unknown;
  /** Issue #1080 P2: the stored `weeklyRewards` value, verbatim. */
  weeklyRewardsRaw: unknown;
  /** 上級注文 1.0 §10: the stored `advancedOrders` value, verbatim. */
  advancedOrdersRaw: unknown;
}

const KNOWN_SAVE_KEYS: ReadonlySet<string> = new Set([
  "schemaVersion",
  "dex",
  "pitzBalance",
  "ownedIngredientIds",
  "missionBest",
  "inventory",
  "starterGrantClaimedRecipeIds",
  "unlockedForShopIngredientIds",
  "discoveryHintPurchases",
  "discoveryHintFacts",
  "discoveredTechniqueIds",
  "dinnerMissionRecords",
  // Research 2.0 Phase 2: the negative ledger. Known => not an opaque extra; `extractForwardCompatExtras` reads its
  // unknown-id part (`researchExclusions` below) and `writeSave` unions it back.
  "researchExclusions",
  // B案 Phase 1b: the shop progression state. Known => `writeSave` merges into the stored value (`shopProgressForWrite`).
  "shopProgress",
  // M2 (§4): known => never an opaque extra; `writeSave` puts the stored value back, or merges a snapshot's state into it.
  REGULARS_SAVE_KEY,
  SHOP_GROWTH_SAVE_KEY,
  SHOP_SETUP_SAVE_KEY,
  // Issue #1080 P2: known => never an opaque extra; handled like the M2 items.
  WEEKLY_REWARDS_SAVE_KEY,
  // 上級注文 1.0 §10.3: known => never an opaque extra; handled like the M2 items.
  ADVANCED_ORDERS_SAVE_KEY,
  // DM-4-2: the in-memory name of the parsed Dinner state. Never stored; listed so a stray
  // serialized copy is neither read nor carried through as a forward-compat extra.
  "dinnerMissionRecordsState",
]);

const FORWARD_COMPAT_ID_PATTERN = SAVE_ID_PATTERN;

function isForwardCompatUnknownId(value: unknown, knownIds: readonly string[]): value is string {
  return (
    typeof value === "string" && FORWARD_COMPAT_ID_PATTERN.test(value) && !knownIds.includes(value)
  );
}

function unknownIdsIn(raw: unknown, knownIds: readonly string[]): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const id of raw) {
    if (isForwardCompatUnknownId(id, knownIds)) seen.add(id);
  }
  return Array.from(seen);
}

function extractForwardCompatExtras(raw: unknown): ForwardCompatExtras | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if ((r.schemaVersion !== 1 && r.schemaVersion !== 2) || !Array.isArray(r.dex)) return null;

  const topLevel: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(r)) {
    if (KNOWN_SAVE_KEYS.has(key) || key === "__proto__") continue;
    topLevel[key] = value;
  }

  const dex = extractStoredDexEntries(r.dex);
  const isUnknownRecipeId = (value: unknown): value is string =>
    isForwardCompatUnknownId(value, KNOWN_RECIPE_IDS);

  const inventory: Record<string, number> = {};
  if (typeof r.inventory === "object" && r.inventory !== null && !Array.isArray(r.inventory)) {
    for (const [id, value] of Object.entries(r.inventory as Record<string, unknown>)) {
      if (isForwardCompatUnknownId(id, KNOWN_INGREDIENT_IDS) && isNonNegativeInteger(value)) {
        inventory[id] = value;
      }
    }
  }

  const discoveryHintPurchases: Record<string, number> = {};
  const rawPurchases = r.discoveryHintPurchases;
  if (typeof rawPurchases === "object" && rawPurchases !== null && !Array.isArray(rawPurchases)) {
    for (const [id, value] of Object.entries(rawPurchases as Record<string, unknown>)) {
      if (isForwardCompatUnknownId(id, KNOWN_RECIPE_IDS) && isPurchasedHintLevel(value)) {
        discoveryHintPurchases[id] = value;
      }
    }
  }

  return {
    topLevel,
    dex,
    ownedIngredientIds: unknownIdsIn(r.ownedIngredientIds, KNOWN_INGREDIENT_IDS),
    ownedOrder: Array.isArray(r.ownedIngredientIds)
      ? r.ownedIngredientIds.filter(
          (id, i, all): id is string =>
            typeof id === "string" && (KNOWN_INGREDIENT_IDS.includes(id) || isForwardCompatUnknownId(id, KNOWN_INGREDIENT_IDS)) && all.indexOf(id) === i,
        )
      : [],
    inventory,
    starterGrantClaimedRecipeIds: unknownIdsIn(r.starterGrantClaimedRecipeIds, KNOWN_RECIPE_IDS),
    unlockedForShopIngredientIds: unknownIdsIn(r.unlockedForShopIngredientIds, KNOWN_INGREDIENT_IDS),
    discoveryHintPurchases,
    discoveryHintFacts: hintFactsFor(r.discoveryHintFacts, isUnknownRecipeId),
    discoveredTechniqueIds: unknownIdsIn(r.discoveredTechniqueIds, KNOWN_TECHNIQUE_IDS),
    dinnerMissionRecordsRaw: r.dinnerMissionRecords,
    researchExclusions: sanitizeResearchExclusions(r.researchExclusions, (id) => !KNOWN_RECIPE_IDS.includes(id)),
    researchExclusionsOpaque:
      r.researchExclusions !== undefined && (typeof r.researchExclusions !== "object" || r.researchExclusions === null || Array.isArray(r.researchExclusions))
        ? r.researchExclusions
        : undefined,
    shopProgressRaw: r.shopProgress,
    regularsRaw: r[REGULARS_SAVE_KEY],
    shopGrowthRaw: r[SHOP_GROWTH_SAVE_KEY],
    shopSetupRaw: r[SHOP_SETUP_SAVE_KEY],
    weeklyRewardsRaw: r[WEEKLY_REWARDS_SAVE_KEY],
    advancedOrdersRaw: r[ADVANCED_ORDERS_SAVE_KEY],
  };
}

/**
 * #668 (R4/R5): Dex entries are kept as stored, per id, so a build that cannot interpret one still never erases it.
 * - `valid`: passes this build's field checks (known recipe, or a well-formed unknown id). Its unknown sub-fields ride along.
 * - `foreign`: a well-formed id whose entry this build rejects (out-of-range BEST, wrong types, ...) -- most likely a newer
 *   build's wider range. Kept verbatim; this build's result for that recipe never overwrites it.
 * One entry per id: the first one this build accepts (exactly what `loadSave` reads), else the first one listed. An id outside
 * `SAVE_ID_PATTERN` or an entry that is not a plain object cannot be carried and is dropped as before.
 */
interface StoredDexEntry {
  id: string;
  raw: Record<string, unknown>;
  valid: boolean;
}

const DEX_CORE_KEYS: ReadonlySet<string> = new Set(["recipeId", "discovered", "bestScore", "bestStars", "timesMade", "unrated"]);

/** Unknown sub-field limits (#668 Owner design). Over a limit only the unknown keys are dropped, never the core five. */
export const MAX_DEX_UNKNOWN_KEYS_PER_ENTRY = 16;
export const MAX_DEX_UNKNOWN_CHARS_PER_ENTRY = 512;
export const MAX_DEX_UNKNOWN_CHARS_TOTAL = 32 * 1024;
export const MAX_DEX_ENTRIES_WITH_UNKNOWN_KEYS = 256;
/**
 * The largest save text a write may produce: `MAX_QUARANTINE_RAW_LENGTH` (a save above that can no longer be backed up) less a
 * 64Ki margin. Derived from the measured sizes: all 67 recipes' Dex ~ 6.5K, + 32Ki unknown Dex data, + `PENDING_ROUND_MAX_BYTES`
 * (64Ki) is ~ 100Ki, so 192Ki is never reached by a save that stays inside its own limits.
 */
export const MAX_SAVE_WRITE_LENGTH = MAX_QUARANTINE_RAW_LENGTH - 64 * 1024;

function extractStoredDexEntries(rawDex: readonly unknown[]): StoredDexEntry[] {
  const isAccepted = (value: unknown): value is string =>
    isKnownRecipeId(value) || isForwardCompatUnknownId(value, KNOWN_RECIPE_IDS);
  const out: StoredDexEntry[] = [];
  const indexById = new Map<string, number>();
  for (const item of rawDex) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) continue;
    const raw = item as Record<string, unknown>;
    const id = raw.recipeId;
    if (typeof id !== "string" || !SAVE_ID_PATTERN.test(id)) continue;
    const valid = sanitizeDexEntry(raw, isAccepted) !== null;
    const at = indexById.get(id);
    if (at === undefined) {
      indexById.set(id, out.length);
      out.push({ id, raw, valid });
    } else if (valid && !out[at].valid) {
      out[at] = { id, raw, valid };
    }
  }
  return out;
}

interface DexMergeBudget {
  /** Stored entries whose unknown keys were considered so far. */
  entries: number;
  chars: number;
  dropped: boolean;
}

/** The unknown sub-fields of one stored entry that fit the limits, in stored key order (a prefix: stops at the first that does not fit). */
function takeUnknownDexKeys(raw: Record<string, unknown>, budget: DexMergeBudget): Record<string, unknown> {
  const kept: Record<string, unknown> = {};
  const keys = Object.keys(raw).filter((k) => !DEX_CORE_KEYS.has(k) && k !== "__proto__");
  if (keys.length === 0) return kept;
  budget.entries += 1;
  if (budget.entries > MAX_DEX_ENTRIES_WITH_UNKNOWN_KEYS) {
    budget.dropped = true;
    return kept;
  }
  let count = 0;
  let chars = 0;
  for (const key of keys) {
    const trial = JSON.stringify({ ...kept, [key]: raw[key] });
    if (
      count + 1 > MAX_DEX_UNKNOWN_KEYS_PER_ENTRY ||
      trial.length > MAX_DEX_UNKNOWN_CHARS_PER_ENTRY ||
      budget.chars + trial.length > MAX_DEX_UNKNOWN_CHARS_TOTAL
    ) {
      budget.dropped = true;
      break;
    }
    kept[key] = raw[key];
    count += 1;
    chars = trial.length;
  }
  budget.chars += chars;
  return kept;
}

/**
 * #668: the Dex to write. `next` (this build's state) is authoritative for what it holds, except where storage holds an entry this
 * build rejects:
 *   1. in `next`, stored entry valid  -> `{ ...stored unknown keys, ...next }` (`next` wins every known field);
 *   2. in `next`, stored entry foreign -> the stored entry, verbatim (this build's result for it is not written);
 *   3. stored but not in `next`        -> appended after, in stored order (known or not, valid or not).
 * `keepUnknownKeys: false` is the size fallback: no unknown sub-fields at all. The Dex `loadSave` reads is not affected.
 */
function mergeDexForWrite(
  next: readonly DexEntry[],
  stored: readonly StoredDexEntry[],
  keepUnknownKeys: boolean,
): { dex: unknown[]; unknownKeysDropped: boolean; keepsForeign: boolean } {
  const budget: DexMergeBudget = { entries: 0, chars: 0, dropped: false };
  const byId = new Map(stored.map((e) => [e.id, e] as const));
  const nextIds = new Set(next.map((e) => e.recipeId));
  const unknownOf = (e: StoredDexEntry) => (keepUnknownKeys ? takeUnknownDexKeys(e.raw, budget) : {});
  let keepsForeign = false;
  const dex: unknown[] = [];
  for (const entry of next) {
    const s = byId.get(entry.recipeId);
    if (!s) dex.push(entry);
    else if (s.valid) dex.push({ ...unknownOf(s), ...entry });
    else {
      keepsForeign = true;
      dex.push(s.raw);
    }
  }
  for (const s of stored) {
    if (nextIds.has(s.id)) continue;
    if (!s.valid) {
      keepsForeign = true;
      dex.push(s.raw);
    } else {
      const { recipeId, discovered, bestScore, bestStars, timesMade, unrated } = s.raw as Record<string, unknown>;
      dex.push({ ...unknownOf(s), recipeId, discovered, bestScore, bestStars, timesMade, ...(unrated === true ? { unrated } : {}) });
    }
  }
  if (!keepUnknownKeys) {
    // Nothing was kept on purpose: report only if there was something to drop.
    const hadUnknown = stored.some((e) => e.valid && Object.keys(e.raw).some((k) => !DEX_CORE_KEYS.has(k) && k !== "__proto__"));
    budget.dropped = hadUnknown;
  }
  return { dex, unknownKeysDropped: budget.dropped, keepsForeign };
}

/**
 * T1a (append-order invariant): the owned list to write. The stored order is kept as it is -- ids
 * this build does not know stay in their acquisition position instead of moving behind later
 * purchases -- then the ids `next` adds are appended in `next`'s order. A known id `next` no longer
 * owns is dropped (ownership only grows, so this never happens outside a reset).
 */
function mergeOwnedOrder(storedOrder: readonly string[], nextKnown: readonly string[]): string[] {
  const keep = new Set(nextKnown);
  const out = storedOrder.filter((id) => !KNOWN_INGREDIENT_IDS.includes(id) || keep.has(id));
  const seen = new Set(out);
  for (const id of nextKnown) if (!seen.has(id)) out.push(id);
  return out;
}

/**
 * Why a write did not happen (Save Compatibility Phase B PR-1, Issue #560). Returned to the caller; the stored save is
 * unchanged in every case.
 * - `unknown-schema`: the stored save is a newer build's (`schemaVersion` above 2). Never overwritten; every write is
 *   refused, every time, until a build that can read it opens it (or an explicit Full Game Reset).
 * - `quarantine-failed` / `quarantine-too-large`: the stored save is unreadable and a verified copy of it could not be
 *   made (storage error, failed read-back, or the text is above `MAX_QUARANTINE_RAW_LENGTH`), so it was not replaced.
 * - `storage-error`: the stored text could not be read at all, so whether it may be replaced is unknown.
 * - `load-failed` (PR-3, N1): this page's startup read of the save failed, so the in-memory state is the default state, not
 *   the player's save. Nothing is written for the rest of the page's life (a later successful read does not lift it); a
 *   reload recovers.
 * - `stale-save` (PR-3, #282): the stored text is not the one this page loaded or last wrote (another tab saved). Not
 *   replaced; a reload loads the newer save. See `./saveSession.ts`.
 * - `save-too-large` (#668): the text to write is above `MAX_SAVE_WRITE_LENGTH` even without the Dex's unknown sub-fields, and
 *   the stored Dex holds an entry this build cannot interpret that would have to be dropped to fit. Nothing is written.
 */
export type SaveWriteBlock =
  | "unknown-schema"
  | "quarantine-failed"
  | "quarantine-too-large"
  | "storage-error"
  | "load-failed"
  | "stale-save"
  | "save-too-large";

/** `raw` is the text the guard read (null = no save), or, after a quarantine, the damaged text now safely held. */
type WriteGuard = { writable: true; raw: string | null } | { writable: false; blocked: SaveWriteBlock };

function guardStoredRoot(storage: StorageLike): WriteGuard {
  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return { writable: false, blocked: "storage-error" };
  }
  // PR-3: the stored text must be the one this page loaded or last wrote (checked before anything else, so a refusal has no
  // side effect -- nothing is quarantined on behalf of a session that must not write).
  const sessionBlock = checkSaveSession(storage, raw);
  if (sessionBlock) return { writable: false, blocked: sessionBlock };
  const stored = classifyStoredSave(raw);
  if (stored.kind === "empty" || stored.kind === "readable") return { writable: true, raw };
  if (stored.kind === "unknown-schema") return { writable: false, blocked: "unknown-schema" };
  // Corrupt: keep the text before it is replaced. Quarantining text that is already held writes nothing.
  const copy = quarantineRaw(storage, raw as string, "corrupt", new Date().toISOString(), SAVE_STORAGE_KEY);
  if (copy.ok) return { writable: true, raw };
  return { writable: false, blocked: copy.reason === "too-large" ? "quarantine-too-large" : "quarantine-failed" };
}

/** Merges the forward-compatible extras currently in storage back into `next` (known fields
 *  always win; extras are only ever appended) and writes it. Every write in this module goes
 *  through here, so no write path can erase data a newer build stored. */
function writeSave(
  storage: StorageLike,
  next: PersistentSaveV2,
  options: {
    requireDinnerRecords?: boolean;
    pendingRound?: PendingRound | null;
    verify?: boolean;
    /** 注文ボード: `undefined` leaves whatever storage holds (it rides through `extras.topLevel`); a board replaces it. */
    orderBoard?: OrderBoard;
    /** M2: `undefined` puts the stored value back as it is; a state is merged into it (`*ForWrite`). */
    regulars?: RegularsSaveState;
    shopGrowth?: ShopGrowthSaveState;
    shopSetup?: ShopSetupSaveState;
    weeklyRewards?: WeeklyRewardsSaveState;
    advancedOrders?: AdvancedOrdersSaveState;
    /** Issue #1100: speculative in-memory serialization; skips diagnostics length bookkeeping. */
    dryRun?: boolean;
  } = {},
): {
  refusedDinnerMissionIds: string[];
  blocked?: SaveWriteBlock;
  journalOccupied?: boolean;
  verifyFailure?: "dropped" | "mismatch";
  dexUnknownKeysDropped?: boolean;
} {
  // Save Compatibility Phase B PR-1 (#560): every write in this module passes this gate FIRST. A stored save this build
  // cannot interpret is never replaced: a newer build's save is left untouched, a damaged one is copied into the
  // quarantine (and the copy verified) before the replacement is written.
  const guard = guardStoredRoot(storage);
  if (!guard.writable) return { refusedDinnerMissionIds: [], blocked: guard.blocked };
  // The guard's own read is the one this write merges into (one read per write, and the decision and the merge always see
  // the same text).
  let extras: ForwardCompatExtras | null = null;
  try {
    extras = guard.raw === null ? null : extractForwardCompatExtras(JSON.parse(guard.raw));
  } catch {
    extras = null;
  }
  // DM-4-2: the Dinner records are merged into what storage holds -- never serialized from
  // `next` -- so a broken record, a future mission id or an unknown field is never dropped or
  // overwritten, and a save that never had a record stays without the key.
  // 注文ボード: never serialized from `next` (its in-memory copy is the parsed one); written only from `options.orderBoard`.
  const {
    dinnerMissionRecordsState,
    researchExclusions: nextExclusions,
    shopProgress: nextShop,
    orderBoard: _parsedBoard,
    // M2: never serialized from `next` (its in-memory copy is the parsed one); written only from the options below.
    regulars: _parsedRegulars,
    shopGrowth: _parsedShopGrowth,
    shopSetup: _parsedShopSetup,
    weeklyRewards: _parsedWeeklyRewards,
    advancedOrders: _parsedAdvancedOrders,
    ...nextFields
  } = next;
  const dinner = mergeDinnerMissionRecordsForWrite(extras?.dinnerMissionRecordsRaw, dinnerMissionRecordsState.records);
  // DM-4-3: the all-or-nothing check again, against what storage holds *at this write* (another tab
  // may have broken the record since the caller's read). Refused -> nothing is stored.
  if (options.requireDinnerRecords && dinner.refusedMissionIds.length > 0) {
    return { refusedDinnerMissionIds: dinner.refusedMissionIds };
  }
  // Research 2.0 Phase 2: the ledger is unioned with the stored unknown-recipe part and written only when non-empty
  // (an empty ledger never creates the key). A stored shape this build cannot read is put back while it has no own.
  const ledger = unionResearchExclusions(nextExclusions, extras?.researchExclusions ?? {});
  const withLedger = <T extends object>(value: T) => {
    if (!isEmptyResearchExclusions(ledger)) return { ...value, researchExclusions: ledger };
    if (extras?.researchExclusionsOpaque !== undefined) return { ...value, researchExclusions: extras.researchExclusionsOpaque };
    return value;
  };
  // B案 Phase 1b: `shopProgress` is merged into what storage holds; a default state writes nothing (no key is created).
  const shopValue = shopProgressForWrite(nextShop, extras?.shopProgressRaw);
  // M2 (§4): each item is the stored value, put back as it is, unless the write carries a state, which is merged into it. A
  // newer build's version is never replaced; a default state never creates the key.
  const m2Values: readonly [string, unknown][] = [
    [REGULARS_SAVE_KEY, regularsForWrite(options.regulars, extras?.regularsRaw)],
    [SHOP_GROWTH_SAVE_KEY, shopGrowthForWrite(options.shopGrowth, extras?.shopGrowthRaw)],
    [SHOP_SETUP_SAVE_KEY, shopSetupForWrite(options.shopSetup, extras?.shopSetupRaw)],
    [WEEKLY_REWARDS_SAVE_KEY, weeklyRewardsForWrite(options.weeklyRewards, extras?.weeklyRewardsRaw)],
    [ADVANCED_ORDERS_SAVE_KEY, advancedOrdersForWrite(options.advancedOrders, extras?.advancedOrdersRaw)],
  ];
  const withM2 = <T extends object>(value: T) => {
    let out: object = value;
    for (const [key, item] of m2Values) if (item !== undefined) out = { ...out, [key]: item };
    return out as T;
  };
  const withShop = <T extends object>(value: T) =>
    withM2(shopValue === undefined ? value : { ...value, shopProgress: shopValue });
  const withDinner = <T extends object>(value: T) =>
    withShop(withLedger(dinner.value === undefined ? value : { ...value, dinnerMissionRecords: dinner.value }));
  // R8 (#617): the `pendingRound` journal. `undefined` leaves whatever storage holds (it rides through `extras.topLevel` like any
  // key this build does not own); an object replaces it; `null` removes it. A held journal (one this build cannot act on) and a
  // journal of another round are never replaced or removed -- the caller is told, and nothing is written.
  const storedJournal = readStoredPendingRound(extras?.topLevel[PENDING_ROUND_KEY]);
  if (options.pendingRound !== undefined && !journalMayChange(storedJournal, options.pendingRound)) {
    return { refusedDinnerMissionIds: [], journalOccupied: true };
  }
  const withBoard = <T extends object>(value: T): T =>
    options.orderBoard === undefined ? value : { ...value, [ORDER_BOARD_SAVE_KEY]: serializeOrderBoard(options.orderBoard) };
  const withJournal = <T extends object>(raw: T): object => {
    const value = withBoard(raw);
    if (options.pendingRound === undefined) return value;
    if (options.pendingRound === null) {
      const { [PENDING_ROUND_KEY]: _removed, ...rest } = value as Record<string, unknown>;
      return rest;
    }
    return { ...value, [PENDING_ROUND_KEY]: options.pendingRound };
  };
  const finishWrite = (serialized: string, extra: { dexUnknownKeysDropped?: boolean } = {}) => {
    storage.setItem(SAVE_STORAGE_KEY, serialized);
    if (!options.dryRun) noteWriteAttemptLength(serialized.length);
    if (options.verify) {
      // Read-back: a storage that accepts `setItem` and then does not hold the text is a failed save, not a successful one.
      // #1035: a read-back that is wrong or throws once does not prove the text is missing. Read again; if the storage does hold
      // exactly what was written, the write landed, so the session's expected text must move with it (otherwise this tab's next
      // write reads its OWN text as "another screen's update" and is refused until a reload).
      let back: string | null;
      let readThrew: unknown = null;
      try {
        back = storage.getItem(SAVE_STORAGE_KEY);
      } catch (error) {
        readThrew = error;
        back = null;
      }
      if (back !== serialized) {
        let again: string | null = null;
        let rereadFailed = false;
        try {
          again = storage.getItem(SAVE_STORAGE_KEY);
        } catch {
          rereadFailed = true;
        }
        if (!rereadFailed && again === serialized) {
          back = again;
        } else if (readThrew !== null) {
          throw readThrew; // unchanged behavior: an unreadable storage is reported as `unavailable`
        } else {
          return { refusedDinnerMissionIds: [], verifyFailure: back === guard.raw ? ("dropped" as const) : ("mismatch" as const) };
        }
      }
    }
    noteSaveWritten(storage, serialized);
    return { refusedDinnerMissionIds: [], ...extra };
  };
  if (!extras) {
    return finishWrite(JSON.stringify(withJournal(withDinner(nextFields))));
  }
  const appendNew = (base: readonly string[], more: readonly string[]) => [
    ...base,
    ...more.filter((id) => !base.includes(id)),
  ];
  const assemble = (dex: unknown[]) => ({
    ...extras.topLevel,
    ...nextFields,
    dex,
    ownedIngredientIds: mergeOwnedOrder(extras.ownedOrder, next.ownedIngredientIds),
    inventory: { ...extras.inventory, ...next.inventory },
    starterGrantClaimedRecipeIds: appendNew(
      next.starterGrantClaimedRecipeIds,
      extras.starterGrantClaimedRecipeIds,
    ),
    unlockedForShopIngredientIds: appendNew(
      next.unlockedForShopIngredientIds,
      extras.unlockedForShopIngredientIds,
    ),
    discoveryHintPurchases: { ...extras.discoveryHintPurchases, ...next.discoveryHintPurchases },
    discoveryHintFacts: unionHintFacts(next.discoveryHintFacts, extras.discoveryHintFacts),
    discoveredTechniqueIds: appendNew(next.discoveredTechniqueIds, extras.discoveredTechniqueIds).slice(
      0,
      MAX_TECHNIQUE_LEDGER_SIZE,
    ),
  });
  // #668: the Dex keeps what storage holds (see `mergeDexForWrite`). The whole text is checked against
  // `MAX_SAVE_WRITE_LENGTH` before it is written: over it, the unknown Dex sub-fields go first (reported to the caller); if it
  // still does not fit and the Dex carries an entry this build cannot interpret, nothing is written -- that entry is never dropped.
  let dexMerge = mergeDexForWrite(next.dex, extras.dex, true);
  let serialized = JSON.stringify(withJournal(withDinner(assemble(dexMerge.dex))));
  if (serialized.length > MAX_SAVE_WRITE_LENGTH) {
    dexMerge = mergeDexForWrite(next.dex, extras.dex, false);
    serialized = JSON.stringify(withJournal(withDinner(assemble(dexMerge.dex))));
    if (serialized.length > MAX_SAVE_WRITE_LENGTH && dexMerge.keepsForeign) {
      return { refusedDinnerMissionIds: [], blocked: "save-too-large" };
    }
  }
  return finishWrite(serialized, dexMerge.unknownKeysDropped ? { dexUnknownKeysDropped: true } : {});
}

/** R8: may the journal slot change from `stored` to `next`? A new/updated journal needs an empty slot or its own round; removal needs a readable round. */
function journalMayChange(stored: StoredPendingRound, next: PendingRound | null): boolean {
  if (stored.kind === "held") return false;
  if (next === null) return true;
  return stored.kind === "none" || stored.round.id === next.id;
}

/**
 * Validates a raw parsed JSON value against the PersistentSaveV2 root shape, migrating a v1
 * root forward first when recognized. A malformed root (not an object, unrecognized
 * `schemaVersion`, `dex` not an array) discards the whole save and falls back to fresh --
 * there's no way to trust anything else in it. Problems *inside* an otherwise-valid root (a
 * bad Dex entry, an unknown ingredient id, an invalid inventory entry) are instead repaired
 * field-by-field so they don't need to cost the rest of the save.
 */
function sanitizeSave(raw: unknown): PersistentSaveV2 | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const intermediate = toIntermediateV2(r);
  if (!intermediate) return null;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    dex: sanitizeDex(intermediate.dex),
    pitzBalance: sanitizePitzBalance(intermediate.pitzBalance),
    ownedIngredientIds: sanitizeOwnedIngredientIds(intermediate.ownedIngredientIds),
    missionBest: sanitizeMissionBest(intermediate.missionBest),
    inventory: sanitizeInventory(intermediate.inventory),
    starterGrantClaimedRecipeIds: sanitizeStarterGrantClaimedRecipeIds(
      intermediate.starterGrantClaimedRecipeIds,
    ),
    unlockedForShopIngredientIds: sanitizeUnlockedForShopIngredientIds(
      intermediate.unlockedForShopIngredientIds,
    ),
    discoveryHintPurchases: sanitizeDiscoveryHintPurchases(intermediate.discoveryHintPurchases),
    discoveryHintFacts: sanitizeDiscoveryHintFacts(intermediate.discoveryHintFacts),
    discoveredTechniqueIds: sanitizeDiscoveredTechniqueIds(intermediate.discoveredTechniqueIds),
    // DM-4-2: always the *stored* value of the root (never the migrated intermediate, which holds
    // parsed state). Read for every recognized root, v1 included, so load and `writeSave` (which
    // merges into the same stored value) always see the same records.
    dinnerMissionRecordsState: parseDinnerMissionRecords(r.dinnerMissionRecords),
    // Research 2.0 Phase 2: read from the stored root (like the Dinner records): known recipe ids only.
    researchExclusions: sanitizeResearchExclusions(r.researchExclusions, isKnownRecipeId),
    // B案 Phase 1b: read from the stored root; the key is added only when a readable object is stored, so every save
    // without one loads exactly as before.
    ...shopProgressFieldOf(r.shopProgress),
    // 注文ボード: fail-soft (see `PersistentSaveV2.orderBoard`); the key is added only when the stored value reads.
    ...orderBoardFieldOf(r[ORDER_BOARD_SAVE_KEY]),
    // M2: fail-soft, each key added only when its stored value reads (see `PersistentSaveV2.regulars` and below).
    ...m2FieldsOf(r),
  };
}

function m2FieldsOf(
  r: Record<string, unknown>,
): Pick<PersistentSaveV2, "regulars" | "shopGrowth" | "shopSetup" | "weeklyRewards" | "advancedOrders"> {
  const regulars = readRegularsSave(r[REGULARS_SAVE_KEY]).state;
  const shopGrowth = readShopGrowthSave(r[SHOP_GROWTH_SAVE_KEY]).state;
  const shopSetup = readShopSetupSave(r[SHOP_SETUP_SAVE_KEY]).state;
  const weeklyRewards = readWeeklyRewardsSave(r[WEEKLY_REWARDS_SAVE_KEY]).state;
  const advancedOrders = readAdvancedOrdersSave(r[ADVANCED_ORDERS_SAVE_KEY]).state;
  return {
    ...(regulars === undefined ? {} : { regulars }),
    ...(shopGrowth === undefined ? {} : { shopGrowth }),
    ...(shopSetup === undefined ? {} : { shopSetup }),
    ...(weeklyRewards === undefined ? {} : { weeklyRewards }),
    ...(advancedOrders === undefined ? {} : { advancedOrders }),
  };
}

/** M2 §7.4: what the startup read made of the three M2 items, for the save diagnostics (never any of the stored text). M2-2: also
 *  returned, so the startup can tell an absent / unreadable `shopGrowth` (migrated, §6) from a newer build's (left alone). */
function noteM2ReportsOf(raw: string | null): M2DiagnosticsReports {
  let root: Record<string, unknown> = {};
  if (raw !== null && classifyStoredSave(raw).kind === "readable") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) root = parsed as Record<string, unknown>;
    } catch {
      root = {};
    }
  }
  const shopGrowthRead = readShopGrowthSave(root[SHOP_GROWTH_SAVE_KEY]);
  const reports: M2DiagnosticsReports = {
    regulars: readRegularsSave(root[REGULARS_SAVE_KEY]).report,
    shopGrowth: shopGrowthRead.report,
    shopSetup: readShopSetupSave(root[SHOP_SETUP_SAVE_KEY]).report,
    advancedOrders: readAdvancedOrdersSave(root[ADVANCED_ORDERS_SAVE_KEY]).report,
    // #1002 §8.6: the cutover mark, for the settings' save diagnostics (only when present).
    ...(shopGrowthRead.state?.promotionCutover !== undefined ? { shopGrowthPromotionCutover: true as const } : {}),
  };
  noteM2ReadReports(reports, shopGrowthRead.subKeys ?? null);
  return reports;
}

/** M2 §7.2 / §7.4: what this build's read makes of the three M2 items of a save root (pure; the import confirmation lists it). */
export function m2ReadReportsOfRoot(root: Record<string, unknown>): M2DiagnosticsReports {
  const shopGrowth = readShopGrowthSave(root[SHOP_GROWTH_SAVE_KEY]);
  return {
    regulars: readRegularsSave(root[REGULARS_SAVE_KEY]).report,
    shopGrowth: shopGrowth.report,
    shopSetup: readShopSetupSave(root[SHOP_SETUP_SAVE_KEY]).report,
    advancedOrders: readAdvancedOrdersSave(root[ADVANCED_ORDERS_SAVE_KEY]).report,
    // #1002 §8.6: the cutover mark, for the settings' save diagnostics (only when present).
    ...(shopGrowth.state?.promotionCutover !== undefined ? { shopGrowthPromotionCutover: true as const } : {}),
  };
}

/** What a startup that could not read the storage at all made of the M2 items (nothing: all absent). */
const ABSENT_M2_REPORTS: M2ReadReports = Object.freeze({
  regulars: ABSENT_REPORT,
  shopGrowth: ABSENT_REPORT,
  shopSetup: ABSENT_REPORT,
  advancedOrders: ABSENT_REPORT,
});

function orderBoardFieldOf(raw: unknown): { orderBoard?: OrderBoard } {
  const orderBoard = sanitizeStoredOrderBoard(raw);
  return orderBoard === null ? {} : { orderBoard };
}

function shopProgressFieldOf(raw: unknown): { shopProgress?: ShopProgressState } {
  const shopProgress = sanitizeShopProgress(raw, isKnownRecipeId);
  return shopProgress === undefined ? {} : { shopProgress };
}

/** Minimal storage interface -- matches `Storage` (localStorage/sessionStorage) but lets
 *  tests inject an in-memory fake instead of depending on a DOM/jsdom environment. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * App build (M1 of #571): the one place the storage is chosen. `undefined` = the browser default below (synchronous
 * `window.localStorage`); the native app installs its hydrated adapter here once, before the first render
 * (./nativeStorageBoot.ts). Never set in the browser build.
 */
let defaultStorageOverride: StorageLike | null | undefined;

export function setDefaultStorageOverride(storage: StorageLike | null | undefined): void {
  defaultStorageOverride = storage;
}

export function getDefaultStorage(): StorageLike | null {
  if (defaultStorageOverride !== undefined) return defaultStorageOverride;
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    // Accessing localStorage itself can throw (privacy mode, disabled storage, some
    // embedded webviews) -- treat that exactly like "no storage available".
    return null;
  }
}

/**
 * Loads and validates the save from storage. Never throws: no storage, a storage read
 * error, malformed JSON, an invalid root shape, or an unknown schema version all fall back
 * to a fresh default save so the game is always playable.
 */
export function loadSave(storage: StorageLike | null = getDefaultStorage()): PersistentSaveV2 {
  if (!storage) return createDefaultSave();
  try {
    return parseStoredSave(storage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return createDefaultSave();
  }
}

function parseStoredSave(raw: string | null): PersistentSaveV2 {
  if (raw === null) return createDefaultSave();
  try {
    const parsed: unknown = JSON.parse(raw);
    return sanitizeSave(parsed) ?? createDefaultSave();
  } catch {
    return createDefaultSave();
  }
}

/**
 * The page's STARTUP load (Save Protection PR-3, N1): `loadSave`, plus it tells the write gate what this session loaded.
 * Call it once, where the game state is first built (App's initial state) -- not for later reads, which keep using
 * `loadSave`. A successful read records the stored text as the session's base: later writes are allowed only while the
 * stored text is that base or something this session wrote. A read that THROWS makes the session `load-failed`: the
 * default state returned here is not the player's save, so no write is allowed for the rest of the page's life, even if a
 * later read succeeds (`./saveSession.ts`). Same return value as `loadSave` in every case.
 */
export function loadSaveForSession(storage: StorageLike | null = getDefaultStorage()): PersistentSaveV2 {
  if (!storage) return createDefaultSave();
  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    beginSaveSession(storage, { ok: false });
    return createDefaultSave();
  }
  beginSaveSession(storage, { ok: true, raw });
  noteM2ReportsOf(raw);
  return parseStoredSave(raw);
}

/** R8: `loadSaveForSession` plus the journal found in the same stored text (one read, so the save and the journal always agree). */
export function loadStartupSave(
  storage: StorageLike | null = getDefaultStorage(),
): { save: PersistentSaveV2; pendingRound: StoredPendingRound; m2Reports: M2ReadReports } {
  if (!storage) return { save: createDefaultSave(), pendingRound: { kind: "none" }, m2Reports: ABSENT_M2_REPORTS };
  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    beginSaveSession(storage, { ok: false });
    return { save: createDefaultSave(), pendingRound: { kind: "none" }, m2Reports: ABSENT_M2_REPORTS };
  }
  beginSaveSession(storage, { ok: true, raw });
  const m2Reports = noteM2ReportsOf(raw);
  // Only a save this build reads as its own can carry a journal it may act on (a newer build's or a damaged save yields the default
  // state here, and a journal must never be settled onto that).
  return {
    save: parseStoredSave(raw),
    pendingRound: classifyStoredSave(raw).kind === "readable" ? readJournalFromRaw(raw) : { kind: "none" },
    m2Reports,
  };
}

function dexEntriesEqual(a: DexEntry, b: DexEntry): boolean {
  return (
    a.recipeId === b.recipeId &&
    a.discovered === b.discovered &&
    a.bestScore === b.bestScore &&
    a.bestStars === b.bestStars &&
    a.timesMade === b.timesMade &&
    (a.unrated === true) === (b.unrated === true)
  );
}

function dexEquals(a: DexState, b: readonly DexEntry[]): boolean {
  return a.length === b.length && a.every((entry, i) => dexEntriesEqual(entry, b[i]));
}

/**
 * Persists just the Dex slice of progression. Reads the current save first and only
 * replaces its `dex` field, so any other saved field is preserved rather than reset to
 * default on every write. Swallows storage failures (quota exceeded, storage disabled) --
 * the round already happened in memory, so a failed save must never break gameplay.
 *
 * Skips the write entirely when `dex` already matches what `loadSave` reads back. This is
 * more than an optimization: App.tsx's persistence effect also fires once on mount with
 * whatever Dex hydration produced, and if storage holds a save this client doesn't
 * recognize (e.g. a newer `schemaVersion`), hydration falls back to an empty Dex -- without
 * this check, that mount-time call would immediately overwrite the unrecognized save with a
 * fresh empty one, destroying real progression before the player did anything. Since a
 * genuinely unrecognized save's Dex ([]) is never equal to a *real* Dex the player has
 * actually earned, skipping no-op writes here also means "don't touch a save you can't
 * make sense of" for free.
 */
export function persistDex(
  dex: DexState,
  storage: StorageLike | null = getDefaultStorage(),
): PersistWriteResult {
  if (!storage) return {};
  try {
    const current = loadSave(storage);
    if (dexEquals(dex, current.dex)) return {};
    const next: PersistentSaveV2 = { ...current, dex: [...dex] };
    const written = writeSave(storage, next);
    if (written.blocked) return { blocked: written.blocked };
    return written.dexUnknownKeysDropped ? { dexUnknownKeysDropped: true } : {};
  } catch {
    // Storage full, disabled, or otherwise unavailable -- gameplay continues unaffected.
    return {};
  }
}

/** What a persist call reports besides throwing nothing: why the write was refused (#560), if it was. */
export interface PersistWriteResult {
  blocked?: SaveWriteBlock;
  /** #668: the write succeeded but some unknown Dex sub-fields were over a limit and were not kept. */
  dexUnknownKeysDropped?: boolean;
}

/** True when both id lists contain exactly the same set of ids, ignoring order/duplicates.
 *  Used by `persistProgress` to decide whether `ownedIngredientIds` actually changed (a fresh
 *  purchase appends an id; comparing as sets means a save whose list happens to be in a
 *  different order, e.g. after `sanitizeOwnedIngredientIds`'s dedupe, is still treated as
 *  unchanged rather than triggering a spurious write). */
function sameStringSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((id) => setB.has(id));
}

/** True when both inventory maps carry the same per-id stock values -- unlike
 *  `sameStringSet`, key *presence* alone isn't enough here (values matter, not just which ids
 *  are tracked), so this compares every id appearing in either map, treating an absent key as
 *  `0` (matching `sanitizeInventory`/`hasStock`'s own "absent = 0" convention). */
function sameInventory(a: InventoryState, b: InventoryState): boolean {
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) {
    if ((a[id] ?? 0) !== (b[id] ?? 0)) return false;
  }
  return true;
}

/** The progression fields `GameState` itself owns (src/state/gameReducer.ts) -- everything
 *  `persistProgress` patches in one merge. Deliberately excludes `missionBest`, which lives
 *  outside GameState (Mission run state, src/mission/lunchRush.ts) and is only ever written
 *  through `persistMissionBest`. */
export interface ProgressionSnapshot {
  dex: DexState;
  pitzBalance: number;
  ownedIngredientIds: readonly string[];
  inventory: InventoryState;
  /** EP4: the Starter Grant ledger (../state/starterStock.ts) -- persisted alongside the other
   *  three so a grant applied this session (REGISTER_TO_DEX/MISSION_NEXT_ORDER) survives a
   *  reload exactly like the `ownedIngredientIds`/`inventory` it credited in the same
   *  transition. */
  starterGrantClaimedRecipeIds: readonly string[];
  /** I4b-2: the Shop entitlement ledger. Optional so a caller that does not track it yet leaves
   *  the stored list exactly as it is; when given, its ids are appended to the stored ones
   *  (sanitized, never removed). */
  unlockedForShopIngredientIds?: readonly string[];
  /** HE-1: the Discovery Hint purchase ledger. Optional like `unlockedForShopIngredientIds`: an
   *  absent value leaves the stored ledger as it is; a given one is merged per id with `max`
   *  (never lowered, never removed). */
  discoveryHintPurchases?: Readonly<Record<string, number>>;
  /** H3-2: the Selectable Hint fact ledger. Optional -- absent leaves the stored ledger as it is
   *  (no caller passes it before H3-3); a given one is merged per recipe as a set union (never
   *  lowered, never removed). */
  discoveryHintFacts?: Readonly<Record<string, readonly string[]>>;
  /** TQ-1A: the technique ledger. Optional -- absent leaves the stored ledger as it is (no caller
   *  passes it before TQ-1C); a given one is merged as a union (never lowered, never removed). */
  discoveredTechniqueIds?: readonly string[];
  /** DM-4-2: Dinner mission records to store (DM-4-1 settlement output). Optional -- absent leaves
   *  the stored records as they are. Each given record is merged into the stored one
   *  (`mergeDinnerMissionRecord`: first-clear flag OR-ed, clears max, bests monotonic within a
   *  revision); a record of a blocked mission (broken stored record) is refused, never written. */
  dinnerMissionRecordUpdates?: Readonly<Record<string, DinnerMissionRecord>>;
  /** Research 2.0 Phase 2: the negative ledger. Optional -- absent leaves the stored ledger as it is; a given one is
   *  merged per recipe as a set union (never lowered, never removed; known recipe ids only). */
  researchExclusions?: ResearchExclusions;
  /** B案 Phase 1b: the shop progression state. Optional -- absent leaves the stored value as it is; a given one is merged
   *  (reputation max, granted recipes union). A default state on a save without the key writes
   *  nothing, so a legacy session never creates `shopProgress`. */
  shopProgress?: ShopProgressState;
  /** DM-4-3: all-or-nothing for the Dinner settlement. When true and any record update
   *  is refused (its mission became blocked in storage underneath this session), NOTHING is written
   *  -- not the Pitz either -- so a payout can never be saved without the record that proves it.
   *  The runtime passes true; the default (false) keeps DM-4-2's per-field behavior. */
  requireDinnerRecords?: boolean;
  /** R8 (#617): the `pendingRound` journal. `undefined` leaves the stored journal as it is (the default for every caller that
   *  does not own one); a journal is written together with the rest of this snapshot in the same `setItem`; `null` removes it.
   *  A stored journal this build cannot act on (held) or that belongs to another round is never replaced or removed. */
  pendingRound?: PendingRound | null;
  /** 注文ボード（shop model only）: the board to store, replacing the stored one (latest wins). `undefined` (legacy, or no board
   *  drawn yet this session) and `null` (a `GameState` passed as a snapshot) leave the stored value as it is. */
  orderBoard?: OrderBoard | null;
  /** M2 (§4): the three new items. Each optional: `undefined` leaves the stored value as it is (every caller today -- the game
   *  does not hold them yet, M2-1); a given state is merged into the stored one by the item's rules (`regulars`: per customer
   *  the larger `served`, milestones union, clocks max; `shopGrowth`: max / union; `shopSetup`: the larger `rev`). A default
   *  state on a save without the key writes nothing. */
  regulars?: RegularsSaveState;
  shopGrowth?: ShopGrowthSaveState;
  shopSetup?: ShopSetupSaveState;
  /** Issue #1080 P2: merged into the stored `weeklyRewards` (markers union, `checkedThrough` max). `undefined` leaves it as it is. */
  weeklyRewards?: WeeklyRewardsSaveState;
  /** 上級注文 1.0 §10: merged into the stored `advancedOrders` (`onBoard` latest wins, counts max). `undefined` leaves it as it is
   *  (every caller while `ADVANCED_ORDERS_ENABLED` is off). A default state on a save without the key writes nothing. */
  advancedOrders?: AdvancedOrdersSaveState;
}

/** What `persistProgress` reports back (DM-4-2). Every other outcome stays silent as before
 *  (storage errors are swallowed). */
export interface PersistProgressResult {
  /** Dinner record updates that were not stored: blocked mission, broken container or invalid
   *  record. A caller must never have paid for one of these (fail-closed, DM-4-3). */
  refusedDinnerMissionIds: string[];
  /** Present when nothing was written because the stored save is protected (#560, `SaveWriteBlock`). Absent otherwise. */
  blocked?: SaveWriteBlock;
  /** R8: the journal slot is held by another round or by a journal this build cannot act on, so nothing was written. */
  journalOccupied?: boolean;
  /** #668: written, but some unknown Dex sub-fields were over a limit and were not kept (the core Dex is complete). */
  dexUnknownKeysDropped?: boolean;
}

/** Per-id `max` of two purchase ledgers, sanitized. A level can only go up. */
function mergeDiscoveryHintPurchases(
  stored: Readonly<Record<string, number>>,
  snapshot: Readonly<Record<string, number>>,
): Record<string, number> {
  const merged: Record<string, number> = { ...stored };
  for (const [id, level] of Object.entries(sanitizeDiscoveryHintPurchases(snapshot))) {
    merged[id] = Math.max(merged[id] ?? 0, level);
  }
  return merged;
}

function sameLevels(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) {
    if (a[id] !== b[id]) return false;
  }
  return true;
}

/**
 * Canonical write path (Phase 3C-5) for every progression field `GameState` itself tracks --
 * `dex`, `pitzBalance`, `ownedIngredientIds` -- patched together in one read-modify-write
 * against the current save. Supersedes calling `persistDex` alone from App.tsx: a Pitz-balance
 * change (Mission reward) or an ownership change (a purchase) needs saving exactly as much as
 * a Dex change does, and merging all three in one write here means they can never race each
 * other into clobbering one another (each call reads the *current* save fresh, so a `dex`-only
 * change never has stale pre-purchase `pitzBalance` sitting in its `snapshot`, since callers
 * always pass the full current `GameState` slice, not a partial one).
 *
 * `missionBest` is never touched here -- it's read fresh from the current save and carried
 * through unchanged (`...current`), exactly like `persistDex`'s own pattern. Skips the write
 * entirely when nothing in the snapshot actually differs from what's stored (same reasoning as
 * `persistDex`'s no-op skip: avoids clobbering a save this client doesn't fully recognize with
 * a redundant, no-op write on mount). Swallows storage failures like every other write in this
 * module -- a failed save must never break gameplay.
 */
export function persistProgress(
  snapshot: ProgressionSnapshot,
  storage: StorageLike | null = getDefaultStorage(),
): PersistProgressResult {
  const result = persistProgressImpl(snapshot, storage, false);
  return {
    refusedDinnerMissionIds: result.refusedDinnerMissionIds,
    ...(result.blocked ? { blocked: result.blocked } : {}),
    ...(result.journalOccupied ? { journalOccupied: true } : {}),
    ...(result.dexUnknownKeysDropped ? { dexUnknownKeysDropped: true } : {}),
  };
}

/** Why a synchronous round commit did not happen (R8, #617). `blocked` = the save is protected (PR-1/2/3); the others failed. */
export type CommitFailure = "quota" | "unavailable" | "dropped" | "mismatch" | "oversize" | "occupied";

export type CommitResult =
  | { status: "ok"; dexUnknownKeysDropped?: true }
  | { status: "blocked"; block: SaveWriteBlock }
  | { status: "failed"; failure: CommitFailure };

function failureOfStorageError(error: unknown): CommitFailure {
  const e = error as { name?: unknown; code?: unknown } | null;
  if (e && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014)) return "quota";
  return "unavailable";
}

/**
 * R8 (#617): the synchronous, verified counterpart of `persistProgress`, for the moments where the game must not move on
 * unless the save really holds the new state (CONFIRM_BAKE with a journal, the registration that ends it). Same merge and
 * the same write gate (PR-1/2/3) as `persistProgress`, in one `setItem`, but it reports instead of swallowing:
 *   - `blocked`: the save is protected, nothing was written;
 *   - `failed`: `quota` / `unavailable` (the storage threw or is gone), `dropped` (accepted, read back unchanged),
 *     `mismatch` (accepted, read back as something else), `oversize` (the journal is above the hard cap, nothing was
 *     written), `occupied` (the journal slot is not free for this round).
 * A snapshot identical to what is stored is `ok` (the save already holds that state).
 */
export function commitProgress(
  snapshot: ProgressionSnapshot,
  storage: StorageLike | null = getDefaultStorage(),
): CommitResult {
  return commitResultOf(verifyProgress({ ...snapshot, requireDinnerRecords: false }, storage));
}

/** Dinner's balance and reputation can only be committed with its clear record. */
export function commitDinnerProgress(
  snapshot: ProgressionSnapshot,
  storage: StorageLike | null = getDefaultStorage(),
): CommitResult | { status: "records-refused"; missionIds: readonly string[] } {
  const result = verifyProgress({ ...snapshot, requireDinnerRecords: true }, storage);
  if (result.refusedDinnerMissionIds.length > 0) {
    return { status: "records-refused", missionIds: result.refusedDinnerMissionIds };
  }
  return commitResultOf(result);
}

type VerifiedProgressResult = PersistProgressResult & { failure?: CommitFailure };

function verifyProgress(snapshot: ProgressionSnapshot, storage: StorageLike | null): VerifiedProgressResult {
  if (!storage) return { refusedDinnerMissionIds: [], failure: "unavailable" };
  if (snapshot.pendingRound && pendingRoundByteLength(snapshot.pendingRound) > PENDING_ROUND_MAX_BYTES) {
    return { refusedDinnerMissionIds: [], failure: "oversize" };
  }
  return persistProgressImpl(snapshot, storage, true);
}

function commitResultOf(result: VerifiedProgressResult): CommitResult {
  if (result.blocked) return { status: "blocked", block: result.blocked };
  if (result.failure) return { status: "failed", failure: result.failure };
  if (result.journalOccupied) return { status: "failed", failure: "occupied" };
  return result.dexUnknownKeysDropped ? { status: "ok", dexUnknownKeysDropped: true } : { status: "ok" };
}

function persistProgressImpl(
  snapshot: ProgressionSnapshot,
  storage: StorageLike | null,
  strict: boolean,
  dryRun = false,
): VerifiedProgressResult {
  // DM-4-2: Dinner record updates this call refused (blocked mission, broken container, invalid
  // record). Reported so DM-4-3 can assert it never paid for a record that could not be stored.
  let refusedDinnerMissionIds: string[] = [];
  let blocked: SaveWriteBlock | undefined;
  let journalOccupied = false;
  let dexUnknownKeysDropped = false;
  let failure: CommitFailure | undefined;
  if (!storage) return { refusedDinnerMissionIds };
  try {
    const current = loadSave(storage);
    const nextDex = [...snapshot.dex];
    const nextPitzBalance = sanitizePitzBalance(snapshot.pitzBalance);
    const nextOwnedIngredientIds = sanitizeOwnedIngredientIds([...snapshot.ownedIngredientIds]);
    const nextInventory = sanitizeInventory(snapshot.inventory);
    const nextClaimedRecipeIds = sanitizeStarterGrantClaimedRecipeIds([
      ...snapshot.starterGrantClaimedRecipeIds,
    ]);

    const dexUnchanged = dexEquals(nextDex, current.dex);
    const pitzUnchanged = nextPitzBalance === current.pitzBalance;
    const ownedUnchanged = sameStringSet(nextOwnedIngredientIds, current.ownedIngredientIds);
    const inventoryUnchanged = sameInventory(nextInventory, current.inventory);
    const claimedUnchanged = sameStringSet(
      nextClaimedRecipeIds,
      current.starterGrantClaimedRecipeIds,
    );
    // A ledger, not a replaceable value: the stored ids always stay and the snapshot's are
    // appended, so no write can re-lock a material. Only `resetSave` (Full Game Reset) clears it.
    const nextUnlockedForShop =
      snapshot.unlockedForShopIngredientIds === undefined
        ? current.unlockedForShopIngredientIds
        : sanitizeUnlockedForShopIngredientIds([
            ...current.unlockedForShopIngredientIds,
            ...snapshot.unlockedForShopIngredientIds,
          ]);
    const unlockedForShopUnchanged = sameStringSet(
      nextUnlockedForShop,
      current.unlockedForShopIngredientIds,
    );
    // HE-1: a ledger like the one above -- merged per id with `max`, so a stale snapshot can never
    // lower or drop a purchase. Only `resetSave` (Full Game Reset) clears it.
    const nextDiscoveryHintPurchases =
      snapshot.discoveryHintPurchases === undefined
        ? current.discoveryHintPurchases
        : mergeDiscoveryHintPurchases(current.discoveryHintPurchases, snapshot.discoveryHintPurchases);
    const purchasesUnchanged = sameLevels(nextDiscoveryHintPurchases, current.discoveryHintPurchases);
    // H3-2: the fact ledger -- a per-recipe union, so a stale snapshot never drops a fact.
    const nextDiscoveryHintFacts =
      snapshot.discoveryHintFacts === undefined
        ? current.discoveryHintFacts
        : unionHintFacts(current.discoveryHintFacts, sanitizeDiscoveryHintFacts(snapshot.discoveryHintFacts));
    const factsUnchanged = sameHintFacts(nextDiscoveryHintFacts, current.discoveryHintFacts);
    // TQ-1A: the technique ledger -- a union, so a stale snapshot never drops a technique.
    const nextDiscoveredTechniqueIds =
      snapshot.discoveredTechniqueIds === undefined
        ? current.discoveredTechniqueIds
        : sanitizeDiscoveredTechniqueIds([...current.discoveredTechniqueIds, ...snapshot.discoveredTechniqueIds]);
    const techniquesUnchanged = sameStringSet(nextDiscoveredTechniqueIds, current.discoveredTechniqueIds);
    // DM-4-2: Dinner records -- merged per mission, never lowered; blocked missions are skipped
    // here and refused again by `writeSave` against what storage actually holds.
    const dinnerMerge = mergeSnapshotDinnerRecords(current.dinnerMissionRecordsState, snapshot.dinnerMissionRecordUpdates);
    refusedDinnerMissionIds = dinnerMerge.refusedMissionIds;
    if (snapshot.requireDinnerRecords && refusedDinnerMissionIds.length > 0) return { refusedDinnerMissionIds };
    const dinnerUnchanged = dinnerMerge.state === current.dinnerMissionRecordsState;
    const nextResearchExclusions =
      snapshot.researchExclusions === undefined
        ? current.researchExclusions
        : unionResearchExclusions(current.researchExclusions, sanitizeResearchExclusions(snapshot.researchExclusions, isKnownRecipeId));
    const exclusionsUnchanged = sameResearchExclusions(nextResearchExclusions, current.researchExclusions);
    // B案 Phase 1b: merged like the ledgers above. The default state is never stored where storage has none.
    const nextShopProgress = nextShopProgressOf(current.shopProgress, snapshot.shopProgress);
    const shopUnchanged = sameShopProgress(nextShopProgress, current.shopProgress);
    const journalUnchanged = pendingRoundUnchanged(snapshot.pendingRound, storage);
    const boardToWrite = snapshot.orderBoard ?? undefined;
    const boardUnchanged = boardToWrite === undefined || sameStoredOrderBoard(boardToWrite, current.orderBoard);
    // M2: each item merged into the stored one; `undefined` = nothing to write for it.
    const nextRegulars = nextM2ItemOf(current.regulars, snapshot.regulars, EMPTY_REGULARS_SAVE, normalizeRegularsSave, mergeRegularsSave, isDefaultRegularsSave);
    const regularsUnchanged = nextRegulars === undefined || sameRegularsSave(nextRegulars, current.regulars);
    const nextShopGrowth = nextM2ItemOf(current.shopGrowth, snapshot.shopGrowth, DEFAULT_SHOP_GROWTH_SAVE, normalizeShopGrowthSave, mergeShopGrowthSave, isDefaultShopGrowthSave);
    const shopGrowthUnchanged = nextShopGrowth === undefined || sameShopGrowthSave(nextShopGrowth, current.shopGrowth);
    const nextShopSetup = nextM2ItemOf(current.shopSetup, snapshot.shopSetup, EMPTY_SHOP_SETUP_SAVE, normalizeShopSetupSave, mergeShopSetupSave, isDefaultShopSetupSave);
    const shopSetupUnchanged = nextShopSetup === undefined || sameShopSetupSave(nextShopSetup, current.shopSetup);
    const nextWeeklyRewards = nextM2ItemOf(current.weeklyRewards, snapshot.weeklyRewards, DEFAULT_WEEKLY_REWARDS_SAVE, normalizeWeeklyRewardsSave, mergeWeeklyRewardsSave, isDefaultWeeklyRewardsSave);
    const weeklyRewardsUnchanged = nextWeeklyRewards === undefined || sameWeeklyRewardsSave(nextWeeklyRewards, current.weeklyRewards);
    const nextAdvancedOrders = nextM2ItemOf(current.advancedOrders, snapshot.advancedOrders, EMPTY_ADVANCED_ORDERS_SAVE, normalizeAdvancedOrdersSave, mergeAdvancedOrdersSave, isDefaultAdvancedOrdersSave);
    const advancedOrdersUnchanged = nextAdvancedOrders === undefined || sameAdvancedOrdersSave(nextAdvancedOrders, current.advancedOrders);
    if (
      dexUnchanged &&
      pitzUnchanged &&
      ownedUnchanged &&
      inventoryUnchanged &&
      claimedUnchanged &&
      unlockedForShopUnchanged &&
      purchasesUnchanged &&
      factsUnchanged &&
      techniquesUnchanged &&
      dinnerUnchanged &&
      exclusionsUnchanged &&
      shopUnchanged &&
      journalUnchanged &&
      boardUnchanged &&
      regularsUnchanged &&
      shopGrowthUnchanged &&
      shopSetupUnchanged &&
      weeklyRewardsUnchanged &&
      advancedOrdersUnchanged
    ) {
      if (!dryRun) {
        let currentRaw: string | null = null;
        try {
          currentRaw = storage.getItem(SAVE_STORAGE_KEY);
        } catch {
          currentRaw = null;
        }
        if (checkSaveSession(storage, currentRaw) === "stale-save") {
          reconcileIdenticalProgress(storage, snapshot, currentRaw);
        }
      }
      return { refusedDinnerMissionIds };
    }

    const next: PersistentSaveV2 = {
      ...current,
      dex: nextDex,
      pitzBalance: nextPitzBalance,
      ownedIngredientIds: nextOwnedIngredientIds,
      inventory: nextInventory,
      starterGrantClaimedRecipeIds: nextClaimedRecipeIds,
      unlockedForShopIngredientIds: nextUnlockedForShop,
      discoveryHintPurchases: nextDiscoveryHintPurchases,
      discoveryHintFacts: nextDiscoveryHintFacts,
      discoveredTechniqueIds: nextDiscoveredTechniqueIds,
      dinnerMissionRecordsState: dinnerMerge.state,
      researchExclusions: nextResearchExclusions,
      ...(nextShopProgress === undefined ? {} : { shopProgress: nextShopProgress }),
    };
    const written = writeSave(storage, next, {
      requireDinnerRecords: snapshot.requireDinnerRecords,
      pendingRound: snapshot.pendingRound,
      verify: strict,
      dryRun,
      orderBoard: boardToWrite,
      ...(regularsUnchanged ? {} : { regulars: nextRegulars }),
      ...(shopGrowthUnchanged ? {} : { shopGrowth: nextShopGrowth }),
      ...(shopSetupUnchanged ? {} : { shopSetup: nextShopSetup }),
      ...(weeklyRewardsUnchanged ? {} : { weeklyRewards: nextWeeklyRewards }),
      ...(advancedOrdersUnchanged ? {} : { advancedOrders: nextAdvancedOrders }),
    });
    if (written.refusedDinnerMissionIds.length > 0) {
      refusedDinnerMissionIds = [...new Set([...refusedDinnerMissionIds, ...written.refusedDinnerMissionIds])];
    }
    blocked = written.blocked;
    journalOccupied = written.journalOccupied === true;
    dexUnknownKeysDropped = written.dexUnknownKeysDropped === true;
    failure = written.verifyFailure;
  } catch (error) {
    // Storage full, disabled, or otherwise unavailable -- gameplay continues unaffected. (A strict commit reports it.)
    if (strict) failure = failureOfStorageError(error);
  }
  return {
    refusedDinnerMissionIds,
    ...(blocked ? { blocked } : {}),
    ...(journalOccupied ? { journalOccupied: true } : {}),
    ...(dexUnknownKeysDropped ? { dexUnknownKeysDropped: true } : {}),
    ...(failure ? { failure } : {}),
  };
}

/**
 * Issue #1100: when two tabs open on the same save that needs a deterministic migration write
 * (e.g. M2-2 `startupShopGrowth` raising rank to match reputation), Tab A writes `R1` and Tab B
 * observes `R1 !== expectedRaw (R0)` via the `storage` event or mount `persistProgress`.
 *
 * Purely in memory (zero real storage I/O, zero quarantine side effects), computes the exact text
 * THIS session would write by applying `snapshot` onto `session.expectedRaw`. ONLY when that text
 * is byte-for-byte identical (`===`) to `storedRaw` does the session advance `expectedRaw` to
 * `storedRaw`. Any 1-byte difference (another tab's Pitz/Dex/orderBoard/pendingRound, unknown key
 * from a newer build, cleared storage, corrupt text, `load-failed`, or `REPLACED_SAVE_SENTINEL`)
 * is NEVER reconciled and stays protected as `stale-save` / `load-failed`.
 */
export function reconcileIdenticalProgress(
  storage: StorageLike | null,
  snapshot: ProgressionSnapshot,
  storedRaw: string | null,
): boolean {
  if (!storage || storedRaw === null) return false;
  const session = getSaveSession(storage);
  if (!session || session.kind !== "loaded") return false;
  if (session.expectedRaw === REPLACED_SAVE_SENTINEL || session.expectedRaw === storedRaw) return false;
  const baseKind = classifyStoredSave(session.expectedRaw).kind;
  if (baseKind !== "empty" && baseKind !== "readable") return false;

  let simulated: string | null = null;
  const sandbox: StorageLike = {
    getItem: (key) => (key === SAVE_STORAGE_KEY ? (simulated ?? session.expectedRaw) : null),
    setItem: (key, value) => {
      if (key === SAVE_STORAGE_KEY) simulated = value;
    },
    removeItem: () => {},
  };
  persistProgressImpl(
    { ...snapshot, requireDinnerRecords: snapshot.requireDinnerRecords ?? true },
    sandbox,
    false,
    true,
  );
  if (simulated !== null && simulated === storedRaw) {
    noteSaveWritten(storage, storedRaw);
    return true;
  }
  return false;
}

/** B案 Phase 1b: the shop state a write stores (`undefined` = none). The snapshot's (sanitized) state is merged into the
 *  stored one; a merge that is still the default where storage holds none stays absent. */
function nextShopProgressOf(
  stored: ShopProgressState | undefined,
  snapshot: ShopProgressState | undefined,
): ShopProgressState | undefined {
  if (snapshot === undefined) return stored;
  const merged = mergeShopProgress(stored ?? EMPTY_SHOP_PROGRESS, sanitizeShopProgress(snapshot, isKnownRecipeId) ?? EMPTY_SHOP_PROGRESS);
  return stored === undefined && isDefaultShopProgress(merged) ? undefined : merged;
}

/**
 * M2: the state a write stores for one item (`undefined` = nothing to write): the snapshot's state (normalized through its
 * stored form) merged into the stored one. A merge that is still the default where storage holds none stays absent.
 */
function nextM2ItemOf<T>(
  stored: T | undefined,
  snapshot: T | undefined,
  empty: T,
  normalize: (state: T) => T,
  merge: (base: T, more: T) => T,
  isDefault: (state: T) => boolean,
): T | undefined {
  if (snapshot === undefined) return undefined;
  const merged = merge(stored ?? empty, normalize(snapshot));
  return stored === undefined && isDefault(merged) ? undefined : merged;
}

/** R8: does storage already hold `wanted` in the journal slot? (`undefined` = the caller does not touch it.) */
function pendingRoundUnchanged(wanted: PendingRound | null | undefined, storage: StorageLike): boolean {
  if (wanted === undefined) return true;
  const stored = readStoredJournal(storage);
  if (wanted === null) return stored.kind === "none";
  return stored.kind === "round" && canonicalJson(stored.round) === canonicalJson(wanted);
}

/** R8: the journal currently in storage, read fresh. Never throws; unreadable storage reads as no journal. */
export function readStoredJournal(storage: StorageLike | null = getDefaultStorage()): StoredPendingRound {
  if (!storage) return { kind: "none" };
  try {
    return readJournalFromRaw(storage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return { kind: "none" };
  }
}

function readJournalFromRaw(raw: string | null): StoredPendingRound {
  if (raw === null) return { kind: "none" };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return { kind: "none" };
    return readStoredPendingRound((parsed as Record<string, unknown>)[PENDING_ROUND_KEY]);
  } catch {
    return { kind: "none" };
  }
}

/** The Dinner records state after applying a snapshot's record updates -- `state` itself (same
 *  object) when nothing would change -- plus the updates that were refused. One merge
 *  (`mergeDinnerMissionRecordsForWrite`) decides everything; the next state is read back from its
 *  result, so the id grammar, field picking and validation can never drift from the write path.
 *  Blocked missions (and a broken container) are refused and keep blocking. */
function mergeSnapshotDinnerRecords(
  state: DinnerMissionRecordsState,
  incoming: Readonly<Record<string, DinnerMissionRecord>> | undefined,
): { state: DinnerMissionRecordsState; refusedMissionIds: string[] } {
  if (incoming === undefined) return { state, refusedMissionIds: [] };
  const allowed: Record<string, DinnerMissionRecord> = {};
  const refused: string[] = [];
  for (const [id, record] of Object.entries(incoming)) {
    if (isDinnerMissionRecordBlocked(state, id)) refused.push(id);
    else allowed[id] = record;
  }
  const write = mergeDinnerMissionRecordsForWrite({ ...state.records }, allowed);
  refused.push(...write.refusedMissionIds);
  if (!write.changed) return { state, refusedMissionIds: refused };
  return {
    state: { ...state, records: parseDinnerMissionRecords(write.value).records },
    refusedMissionIds: refused,
  };
}

/** Reads one mission's persisted BEST score. Never throws (delegates to `loadSave`'s own
 *  safe fallback): no storage, a read error, or a corrupt/absent entry all read back as 0. */
export function loadMissionBest(
  missionId: string,
  storage: StorageLike | null = getDefaultStorage(),
): number {
  const save = loadSave(storage);
  return save.missionBest[missionId] ?? 0;
}

/**
 * Persists a Mission's BEST score, monotonically -- same "never goes down" rule Dex BEST
 * follows (src/state/dex.ts). A write that isn't actually a new BEST is skipped entirely
 * (no-op), the same reasoning as `persistDex`'s no-op skip: it avoids ever downgrading a
 * BEST, and avoids clobbering a save this client doesn't otherwise recognize with a
 * redundant write. Swallows storage failures like every other write in this module -- a
 * failed save must never break gameplay.
 */
export function persistMissionBest(
  missionId: string,
  score: number,
  storage: StorageLike | null = getDefaultStorage(),
): PersistWriteResult {
  if (!storage) return {};
  try {
    const current = loadSave(storage);
    const existingBest = current.missionBest[missionId] ?? 0;
    if (!isNewMissionBest(score, existingBest)) return {};
    const next: PersistentSaveV2 = {
      ...current,
      missionBest: { ...current.missionBest, [missionId]: score },
    };
    const written = writeSave(storage, next);
    return written.blocked ? { blocked: written.blocked } : {};
  } catch {
    // Storage full, disabled, or otherwise unavailable -- gameplay continues unaffected.
    return {};
  }
}

/**
 * Removes the save key, unconditionally -- a LOW-LEVEL primitive for tests and developer tooling. Nothing in the game
 * calls it (Full Game Reset goes through `resetSave`, which keeps an unreadable save in the quarantine first); do not add
 * a player-facing caller. Phase 3C-2 added no user-facing Reset UI of its own.
 */
export function clearSave(storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore -- nothing to clean up if storage itself is unavailable.
  }
}

/** Why a Full Game Reset did not remove the save. The stored save is unchanged in every case but `remove-failed`. */
export type ResetSaveResult =
  | { ok: true }
  | { ok: false; reason: "quarantine-failed" | "quarantine-too-large" | "storage-error" | "remove-failed" };

/**
 * Full Game Reset (Issue #89): clears the save and reports whether it is actually gone --
 * `clearSave` above always swallows storage errors (matching every other writer in this
 * module), which is fine for its original "best-effort dev/test cleanup" purpose but not
 * enough for a player-facing destructive action, which must not claim success (and reload
 * into what would look like a stale, not-actually-reset game) when the underlying
 * `removeItem` silently failed or the key survives it. No storage at all (disabled/
 * unavailable) is reported as success: `loadSave`'s own no-storage branch already falls back
 * to `createDefaultSave()` unconditionally, so there is nothing that could resurrect stale
 * progression in that case either.
 *
 * Save Compatibility Phase B PR-1 (#560): a stored save this build cannot read -- a newer build's (`unknown-schema`) or a
 * damaged one (`corrupt`) -- is copied into the quarantine and the copy verified BEFORE the key is removed; if that fails
 * (or the text is above `MAX_QUARANTINE_RAW_LENGTH`) the key is not touched and the reset reports failure. A reset
 * therefore never destroys such a save outright. It never touches the quarantine itself: only `discardQuarantine`
 * (./saveQuarantine.ts) deletes quarantined data.
 */
export function resetSaveResult(storage: StorageLike | null = getDefaultStorage()): ResetSaveResult {
  if (!storage) return { ok: true };
  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return { ok: false, reason: "storage-error" };
  }
  const stored = classifyStoredSave(raw);
  if (stored.kind === "unknown-schema" || stored.kind === "corrupt") {
    const copy = quarantineRaw(storage, raw as string, stored.kind, new Date().toISOString(), SAVE_STORAGE_KEY);
    if (!copy.ok) return { ok: false, reason: copy.reason === "too-large" ? "quarantine-too-large" : "quarantine-failed" };
  }
  clearSave(storage);
  try {
    if (storage.getItem(SAVE_STORAGE_KEY) !== null) return { ok: false, reason: "remove-failed" };
    noteSaveReset(storage);
    return { ok: true };
  } catch {
    return { ok: false, reason: "remove-failed" };
  }
}

export function resetSave(storage: StorageLike | null = getDefaultStorage()): boolean {
  return resetSaveResult(storage).ok;
}
