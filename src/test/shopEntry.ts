import { act, fireEvent, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { COMPLETE_SIZE } from "../logic/dough2/dough2Params";
import { SAVE_STORAGE_KEY } from "../state/persistence";

/**
 * Phase 5 (Q11 test rewrite, Issue #901): the shop-model entry for App-level suites that used to enter through the legacy HOME
 * (「🍕 ピザを作る」 → Pizza Select, 「🎨 レシピ発見」). The production HOME is the shop HOME (注文を受ける / メニュー開発 / 市場 /
 * ランチラッシュ), so a suite that pins what happens AFTER the entry (cooking, timers, the tray, dialogs) starts here instead.
 * Only the entry changes: what each suite asserts after it stays the same.
 *
 * The same shape as the e2e helpers PR-1 moved to the shop model (e2e/gestures.ts `startFreshMargherita`, e2e/support/orderBoard.ts).
 */

export interface ShopSaveOptions {
  /** Discovered (= on the menu once their stage is open) recipes. Default: margherita. */
  discovered?: readonly string[];
  ownedIngredientIds?: readonly string[];
  inventory?: Record<string, number>;
  pitzBalance?: number;
  reputation?: number;
  /** The order board's orders, by recipe. Default: one margherita order. Pass `[]` for no board. */
  boardRecipeIds?: readonly string[];
  /** Extra top-level save keys (e.g. `unlockedForShopIngredientIds`, `discoveryHintFacts`). */
  extra?: Record<string, unknown>;
}

/** A schema-2 shop save: the menu, the reputation and a deterministic order board. */
export function shopSave(options: ShopSaveOptions = {}): Record<string, unknown> {
  const discovered = options.discovered ?? ["margherita"];
  const owned = options.ownedIngredientIds ?? STARTER_INGREDIENT_IDS;
  const board = options.boardRecipeIds ?? ["margherita"];
  return {
    schemaVersion: 2,
    dex: discovered.map((recipeId) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 })),
    pitzBalance: options.pitzBalance ?? 0,
    ownedIngredientIds: [...owned],
    missionBest: {},
    ...(options.inventory ? { inventory: options.inventory } : {}),
    shopProgress: { reputation: options.reputation ?? 0, grantedMenuRecipeIds: [] },
    ...(board.length > 0
      ? { orderBoard: { v: 1, orders: board.map((recipeId, i) => ({ id: `board-${i + 1}`, recipeId, condition: null })), nextSeq: board.length + 1 } }
      : {}),
    ...options.extra,
  };
}

export function seedShopSave(options: ShopSaveOptions = {}): void {
  window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(shopSave(options)));
}

/** HOME 「注文を受ける」 → the order board → 「この注文を作る」 on `recipeId`'s card: a GUIDED order round at PREPARE / DOUGH. */
export async function takeBoardOrder(user: UserEvent, recipeId = "margherita"): Promise<void> {
  await user.click(screen.getByRole("button", { name: /注文を受ける/ }));
  const card = document.querySelector<HTMLElement>(`[data-testid="order-card"][data-recipe-id="${recipeId}"]`);
  if (!card) throw new Error(`no order card for ${recipeId}`);
  await user.click(within(card).getByRole("button", { name: /この注文を作る/ }));
}

const RECT = { left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0, toJSON: () => {} } as DOMRect;

/**
 * Dough Shaping 2.0 (the shop model's DOUGH step): presses then outward strokes all round until the dough reaches the completion
 * size, the same gesture PizzaStage.dough2.test.tsx pins. Replaces the legacy 8-tap stretch (`completeDoughStep` in the suites).
 */
export function completeDough2Step(): void {
  const el = document.querySelector<HTMLElement>('[data-pizza-drop-target="true"]');
  if (!el) throw new Error("Pizza dough missing");
  el.getBoundingClientRect = () => RECT;
  const pt = (x: number, y: number) => ({ pointerId: 1, isPrimary: true, pointerType: "touch", clientX: (x / 100) * 300, clientY: (y / 100) * 300 });
  const tap = () => {
    fireEvent.pointerDown(el, pt(50, 50));
    fireEvent.pointerUp(el, pt(50, 50));
  };
  const strokeOut = (angle: number) => {
    const at = (r: number) => [50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r] as const;
    fireEvent.pointerDown(el, pt(...at(8)));
    for (let i = 1; i <= 10; i++) fireEvent.pointerMove(el, pt(...at(8 + (38 * i) / 10)));
    fireEvent.pointerUp(el, pt(...at(46)));
  };
  // The committed round shape (what 「次へ」 reads) is updated on each lift; the read-out store waits for an animation frame, which
  // some suites stub, so completion is read from the step's own 「次へ」 (enabled once the dough reaches COMPLETE_SIZE).
  const next = () => screen.queryAllByRole("button", { name: /次へ/ }).find((b) => b.closest(".action-row") || true) as HTMLButtonElement | undefined;
  const done = () => !!next() && !next()!.disabled;
  act(() => {
    for (let i = 0; i < 5; i++) tap();
  });
  for (let s = 0; s < 40 && !done(); s++) {
    act(() => strokeOut((s / 8) * Math.PI * 2 + Math.floor(s / 8) * 0.39));
  }
  if (!done()) throw new Error(`Dough 2.0 did not reach the completion size (${COMPLETE_SIZE})`);
}

/**
 * HOME 「メニュー開発」 (the shop model's Free Cooking; the legacy HOME called it 「レシピ発見」). When the save has cookable
 * Research Entries the mandatory Research Target Picker opens first (#967 / #900); the first target is chosen, as the e2e helper
 * `pickResearchTargetIfPrompted` does. Suites that pin the TARGETLESS contract keep `startTargetlessFreeCookViaTestHook`.
 */
export async function startMenuDevelopment(user: UserEvent): Promise<void> {
  const cta = document.querySelector<HTMLElement>("button.home-action--research");
  if (!cta) throw new Error("HOME メニュー開発 missing");
  await user.click(cta);
  const card = document.querySelector<HTMLElement>(".research-picker__card");
  if (card) await user.click(card);
}
