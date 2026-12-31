import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  getIngredient,
  MAX_INGREDIENT_PALETTE_SLOTS,
  type Ingredient,
  type IngredientCategory,
} from "../data/ingredients";
import { finishTrayIngredients, trayIngredientsFor } from "../logic/prepareDock";
import { IngredientPieceVisual } from "./IngredientPieceVisual";
import type { DoughPoint } from "../logic/pizzaCoordinates";
import { hasPieceDragIntent } from "../logic/pieceDrag";
import type { Recipe } from "../data/recipes";
import { recipeMaterials } from "../data/recipeMaterials";
import { countUsedIngredient } from "../logic/scoring";
import { canPlaceIngredient, canPlacePostBakeIngredient, remainingStock, type InventoryState } from "../state/inventory";
import type { StarterStockMap } from "../state/starterPantry";
import { trayStockDisplay } from "../logic/trayStockDisplay";
import type { PizzaState } from "../state/pizzaState";
import { IngredientGlyph } from "./IngredientGlyph";
import { ShelfChipRow } from "./ShelfChipRow";
import { UiIcon } from "./UiIcon";
import { ingredientShelfLabel, SHELF_ALL_LABEL_JA, type FamilyFilter } from "../data/ingredientShelf";
import { applyTrayFamily, resolveTrayFamily, trayFamilyChoices } from "../logic/trayFamilyFilter";

/**
 * PR-A (Issue #167 §9): the Phase 0 Fresh Audit's own follow-up review found the `∞` badge's
 * *internal* meaning settled (it is the same Stock Gate `remainingStock`/EP1/EP3 display every
 * finite ingredient's `×N` already uses, for the case where stock has no ceiling -- deleting it
 * outright would make Starter vs. purchased ingredients indistinguishable, a real information
 * loss) but left its on-screen *presentation* an open, real-device-verifiable question, not a
 * Phase 0 decision. This PR ships "symbol" (today's `∞`, lowest risk, no copy change) after
 * comparing all three in the Result Report's own screenshot set; "hidden"/"label" are kept as
 * real, working branches here (not deleted after the comparison) so a future real-device finding
 * against "symbol" is a one-line flip, not a re-implementation. Finite stock's own `×N` renders
 * unconditionally in every branch -- this constant only ever affects the UNLIMITED case.
 */
type UnlimitedStockDisplay = "symbol" | "hidden" | "label";
const UNLIMITED_STOCK_DISPLAY: UnlimitedStockDisplay = "symbol";

interface IngredientTrayProps {
  /** 上級注文 1.0 PR-3（記憶注文・P2）: true のあいだ、チップの在庫バッジ `×N`（有限在庫の数字）を出さない。在庫 0 で押せない灰色の見た目は
   *  そのまま残す（置けない理由が分からなくなるため。ゲートの正しさに関わる）。常備／∞ の表示と FINISH の「あと a/b」は変えない。 */
  hideStockCount?: boolean;
  /** 注文／ランチラッシュ／練習（記憶注文以外）: 1タップで複数片が描かれる具材（ソーセージ・ゆで卵等）でも実個数が分かるよう、
   *  チーズ／具材のチップに「置いた数/必要数」を出す。ソースは個数を数えないので出さない。 */
  showNeededCount?: boolean;
  /** メニュー開発・特別注文・記憶注文など必要数をチップに出さないモードでも、1タップ複数片の具材で実個数が分かるよう、
   *  1個以上置いたチーズ／具材のチップに「N個」を出す（Issue #1435）。 */
  showPlacedCount?: boolean;
  activeCategory: IngredientCategory;
  /** Issue #86: the making-step tab strip (MakingStepTabs.tsx, rendered by GameScreen) is now
   *  the tray's own former `category-tabs` -- no in-tray control drives a category switch any
   *  more. Kept optional purely so any remaining caller that still threads App.tsx's old,
   *  already-inert `handleChangeCategory` through doesn't need to change; never read here. */
  onChangeCategory?: (category: IngredientCategory) => void;
  selectedIngredientId: string | null;
  onSelectIngredient: (ingredient: Ingredient) => void;
  /** PR #197 review (P2): called when a page switch is about to hide the currently selected
   *  chip. A selection the player can no longer see must not stay active -- the next pizza tap
   *  would otherwise place that invisible ingredient (consuming finite stock / changing what the
   *  free-cook pizza matches). Optional so callers that never page keep compiling. */
  onClearSelection?: () => void;
  ownedIngredientIds: readonly string[];
  /** Issue #159 P0: the only source of which ingredients this tray offers -- the current
   *  round's recipe, unchanged for both FREE and Lunch Rush (Lunch Rush's own order recipe
   *  already flows through `state.recipe` exactly like FREE's does, so no mode branching is
   *  needed here). Only owned ingredients this recipe's own `requiredIngredients` names are
   *  ever shown (see this component's own render, "recipe-specified materials are decided
   *  automatically per step"). */
  recipe: Recipe;
  /** Progression 2.0 Phase 3-2 (Issue #194): a free-cook round has no recipe to narrow the
   *  offer to, so the tray lists **every OWNED ingredient** of the active step's category
   *  instead of `recipe.requiredIngredients` (Phase-2 design sec. 7: "the final tray shows every
   *  OWNED item, never a recipe subset"). LOCKED/AVAILABLE_TO_BUY ingredients are never listed
   *  (the same `ownedIngredientIds` filter), and an owned ingredient with 0 stock stays listed
   *  but disabled with its `×0` badge -- the existing EP3 Stock Gate contract, never hidden.
   *  Paging (`MAX_INGREDIENT_PALETTE_SLOTS` per page) keeps a large owned set on one screen. */
  freeCook?: boolean;
  /** Issue #86: read-only inputs to the EP3 Stock Gate (`canPlaceIngredient`) and EP1/EP3's own
   *  `remainingStock` -- both already-shipped, reducer-shared functions (src/state/inventory.ts),
   *  reused here purely for *display* (remaining-count badge, disabled chip). Placement itself is
   *  still gated exclusively at the reducer boundary (APPLY_SAUCE/COMMIT_SAUCE_DISPENSE/
   *  PLACE_TOPPING, src/state/gameReducer.ts) -- nothing here bypasses or re-implements that gate,
   *  a disabled chip only ever prevents a *doomed* placement attempt from starting. */
  inventory: InventoryState;
  /** P1-b: finite starter stock for GUIDED / DINNER rounds when `SHOP_SCALE_ENABLED` is ON; omitted = unlimited. */
  starterStock?: StarterStockMap;
  pizza: PizzaState;
  /** FINISH FIN-B: the tray of the FINISH step. Lists only the recipe's late (POST_BAKE) ingredients, gates each chip on
   *  `canPlacePostBakeIngredient` (only the pieces placed in FINISH count against the stock), shows the chip's owned
   *  count AND how many more may be placed, and offers no family filter. Tap-to-place only (no physical drag). */
  finish?: boolean;
  /** Issue #944 Phase 5 (F-8): in the FINISH tray, the ingredients the player already uncovered (bought hints) as placed after
   *  the bake for the research target; their chips carry a small 「後乗せ」 mark. Display only; never gates a chip. */
  knownLateIngredientIds?: readonly string[];
  physicalDragEnabled?: boolean;
  draggableIngredientIds?: readonly string[];
  resolvePhysicalDrop?: (clientX: number, clientY: number) => DoughPoint | null;
  onPhysicalDrop?: (ingredient: Ingredient, point: DoughPoint) => void;
  /** Independent Review P2 (PR #26): bumped by the caller every time RESET_PIZZA fires (see
   *  GameScreen.tsx's `handleResetPizza`). RESET_PIZZA changes only `state.pizza` -- none of
   *  `physicalDragEnabled`/`selectedIngredientId`/`activeCategory` (the three signals already
   *  watched below) moves when it fires -- so without this, a second pointer resetting the
   *  pizza mid-drag left the first pointer's session alive to commit a stale `onPhysicalDrop`
   *  onto the freshly emptied pizza the moment it lifted. */
  resetToken?: number;
  /** Issue #32 Phase 2: bumped by the reducer's own CONFIRM_MAKING_STEP/RESET_PIZZA (see
   *  GameState.makingStepToken, src/state/gameReducer.ts). A step confirmation changes only
   *  `state.makingStep` -- none of the three signals already watched above move when it
   *  fires -- so without this, a physical-drag session started while a step was still open
   *  could survive the confirmation and commit onto the step that follows it. Mirrors
   *  `resetToken`'s own effect below exactly. */
  makingStepToken?: number;
  /** DM-3R-0 (Issue #245): whether a one-page tray still lays out the invisible pager row.
   *  GameScreen passes `false` when no PREPARE step of the round ever pages (its dock height is
   *  reserved per round, so there is no later page to make room for). Defaults to `true`, the
   *  W1 I5b-4b "always keep the pager's place" behavior. */
  reservePagerRow?: boolean;
  /** LC-R5-d (dormant): the tray's ingredient ids in catalog order when the hand feeds the tray; `null` / absent =
   *  today's `trayIngredientsFor` list (every production render while enforcement is off). A change of this list
   *  returns the tray to page 0 (the App evaluates the #197 selection rule in the same render). */
  handIds?: readonly string[] | null;
  /** Issue #396: the tray writes its current family filter here so App's HAND-change selection rule can judge the
   *  filtered first page. Write-only for the tray; the filter itself stays tray state. */
  familyRef?: MutableRefObject<FamilyFilter>;
  /** Issue #399: where the family filter sits. `"inline"` (default) = the utility row below the tray, left of the pager (Issue #396 / #401). `"above"` = its own full-width row above the tray, the utility row keeping
   *  only the pager. GameScreen chooses `"above"` only while the extra row costs the pizza nothing. */
  familyPlacement?: "above" | "inline";
}

interface DragSession {
  pointerId: number;
  pointerType: string;
  ingredient: Ingredient;
  source: HTMLButtonElement;
  startX: number;
  startY: number;
  dragging: boolean;
}

interface DragPreview {
  ingredient: Ingredient;
  x: number;
  y: number;
  valid: boolean;
}

/** Issue #944 Phase 5 (F-8): the FINISH tray's mark, the target card's word for "placed after the bake" (`SHOP_HINT_COPY.late`;
 *  pinned equal by IngredientTray.knownLate.test.tsx, kept local so the tray does not import the shop hint board). */
export const SHOP_HINT_LATE_MARK_JA = "後乗せ";

/** Issue #944 (Owner decision, 2026-12-10): in the FINISH tray the chips carrying the 「後乗せ」 mark are listed first. Order only:
 *  a stable partition, so the marked chips keep their relative order, and so do the unmarked ones. Applied to the whole list
 *  before it is paged, so a marked chip never lands on a later page behind an unmarked one. */
export function knownLateFirst<T extends { id: string }>(items: readonly T[], knownLateIngredientIds: readonly string[] | undefined): T[] {
  if (!knownLateIngredientIds || knownLateIngredientIds.length === 0) return [...items];
  const known = new Set(knownLateIngredientIds);
  return [...items.filter((i) => known.has(i.id)), ...items.filter((i) => !known.has(i.id))];
}

export function IngredientTray({
  activeCategory,
  selectedIngredientId,
  onSelectIngredient,
  onClearSelection,
  ownedIngredientIds,
  recipe,
  freeCook = false,
  inventory,
  starterStock,
  pizza,
  finish = false,
  knownLateIngredientIds,
  physicalDragEnabled = false,
  draggableIngredientIds = [],
  resolvePhysicalDrop,
  onPhysicalDrop,
  resetToken,
  makingStepToken,
  reservePagerRow = true,
  handIds = null,
  familyRef,
  familyPlacement = "inline",
  hideStockCount = false,
  showNeededCount = false,
  showPlacedCount = false,
}: IngredientTrayProps) {
  // Issue #159 P0 (Cooking UI 1-Screen Polish): the tray previously split owned ingredients into
  // "Recommended" (this round's own recipe requirements) and "Other" (every remaining owned
  // ingredient in the category), so FREE play could browse and place ingredients the current
  // recipe never asked for. A real-device Fresh Audit (2026-09-21) found this was both the
  // biggest single contributor to PREPARE overflowing 390x844/361x800 and the mechanism that let
  // a player pick a different (wrong-for-the-recipe) SAUCE mid-step -- see this recipe's own
  // `requiredIngredients` doc comment. The tray now shows only ingredients this recipe actually
  // requires, still gated on ownership exactly as before -- "recipe-specified materials are
  // decided automatically per step" per the issue's own UI policy. This intentionally supersedes
  // Issue #86's "Other"/FREE-creativity behavior (explicitly permitted by #159's own scope guard:
  // "Preserve ... ingredient-selection behavior except where #159 explicitly changes ...
  // locking"); IngredientTray.recommendedOther.test.tsx's old FREE-creativity assertions are
  // updated accordingly (see that file's own new header comment).
  const trayPopulation: Ingredient[] = finish
    ? finishTrayIngredients(recipe, ownedIngredientIds)
    : handIds
    ? handIds.flatMap((id) => {
        const ingredient = getIngredient(id);
        return ingredient ? [ingredient] : [];
      })
    : trayIngredientsFor(activeCategory, { ownedIngredientIds, freeCook, recipe });

  // Phase 4A-1B Human Feel Fix 2 / Issue #86: the visible grid stays a fixed 3x2
  // (MAX_INGREDIENT_PALETTE_SLOTS in data/ingredients.ts), no scrolling -- paged
  // MAX_INGREDIENT_PALETTE_SLOTS at a time. A recipe's own `requiredIngredients` count per
  // category is curated, authored data (today always <=6, see recipes.ts) so this page nav
  // renders in practice only as a defensive cap against a future wider recipe, never for any
  // recipe shipped today.
  const [page, setPage] = useState(0);
  // Issue #396: the 具材 step's family filter. Order is population (ownership -> HAND / pin, above) -> family filter ->
  // pagination, so the filter never changes the hand or a pin. Read against the population now listed (a family
  // nobody holds reads as すべて) and only ever offered on the topping tray.
  const [familySelection, setFamilySelection] = useState<FamilyFilter>("all");
  const familyChoices = activeCategory === "topping" && !finish ? trayFamilyChoices(trayPopulation) : [];
  const family = resolveTrayFamily(familySelection, familyChoices);
  useEffect(() => {
    if (familyRef) familyRef.current = family;
  }, [familyRef, family]);
  const filteredItems: Ingredient[] = family === "all" ? trayPopulation : applyTrayFamily(trayPopulation, family);
  // Issue #944: the FINISH tray lists the chips marked 後乗せ first (order only; see knownLateFirst).
  const requiredItems: Ingredient[] = finish ? knownLateFirst(filteredItems, knownLateIngredientIds) : filteredItems;
  // LC-R5-d (dormant): in hand mode only, an actual change of the hand list returns the tray to page 0 during render
  // (no effect, so no frame shows the old page over the new list). `null` (production) never enters this block.
  const handKey = handIds ? handIds.join("|") : null;
  const [prevHandKey, setPrevHandKey] = useState<string | null>(null);
  if (handKey !== prevHandKey) {
    setPrevHandKey(handKey);
    if (handKey !== null && prevHandKey !== null) setPage(0);
  }
  const pageCount = Math.max(1, Math.ceil(requiredItems.length / MAX_INGREDIENT_PALETTE_SLOTS));
  const currentPage = Math.min(page, pageCount - 1);
  const items = requiredItems.slice(
    currentPage * MAX_INGREDIENT_PALETTE_SLOTS,
    (currentPage + 1) * MAX_INGREDIENT_PALETTE_SLOTS,
  );
  const sessionRef = useRef<DragSession | null>(null);
  const frameRef = useRef<number | null>(null);
  const pendingPointRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickIdRef = useRef<string | null>(null);
  const [preview, setPreview] = useState<DragPreview | null>(null);
  const [announcement, setAnnouncement] = useState({ text: "", sequence: 0 });

  function announce(text: string) {
    setAnnouncement((previous) => ({ text, sequence: previous.sequence + 1 }));
  }
  // Visual Polish 1A (Ingredient Tray Overflow, P1-1): whether any tray content -- the last
  // "Other" row, or the page-nav -- still sits below the area actually visible above the fixed
  // `.prepare-bake-bar`. `contentEndRef` marks the true end of that content (see
  // `.ingredient-panel__content-end` in App.css); the observer's `rootMargin` shrinks its
  // effective viewport by roughly the CTA bar's own reserved height so "intersecting" means
  // "visible above the bar", not merely "within the raw window bounds" (which would include the
  // dead space the bar itself covers). This replaces hand-rolled scrollY/scrollHeight math with
  // one browser-native signal that already recomputes itself on scroll, resize, and any layout
  // change (category switch, page switch, Recommended row appearing/disappearing) without this
  // component needing to know why its own content height just changed.
  const contentEndRef = useRef<HTMLDivElement | null>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);
  // Phase 4A-1B Human Feel fix: set the instant a physical ingredient is touched (not once
  // drag-intent is confirmed), purely so `.ingredient-chip--grabbing` can give the finger
  // immediate visual confirmation. Never read for drag/drop logic -- sessionRef stays the
  // single source of truth there.
  const [grabbedId, setGrabbedId] = useState<string | null>(null);

  function clearScheduledFrame() {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    pendingPointRef.current = null;
  }

  function clearSession() {
    const session = sessionRef.current;
    sessionRef.current = null;
    clearScheduledFrame();
    setPreview(null);
    setGrabbedId(null);
    if (session) {
      try {
        session.source.releasePointerCapture(session.pointerId);
      } catch {
        // Capture may already be gone after pointerup/cancel or an app switch.
      }
    }
  }

  function schedulePreview(clientX: number, clientY: number) {
    pendingPointRef.current = { x: clientX, y: clientY };
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const session = sessionRef.current;
      const point = pendingPointRef.current;
      pendingPointRef.current = null;
      if (!session?.dragging || !point) return;
      setPreview({
        ingredient: session.ingredient,
        x: point.x,
        y: point.y - 30,
        valid: resolvePhysicalDrop?.(point.x, point.y) !== null,
      });
    });
  }

  const suppressClickTimerRef = useRef<number | null>(null);
  const finishDragRef = useRef<(pointerId: number, clientX: number, clientY: number, commit: boolean) => void>(() => {});

  function finishDrag(pointerId: number, clientX: number, clientY: number, commit: boolean) {
    const session = sessionRef.current;
    if (!session || session.pointerId !== pointerId) return;
    if (session.dragging) {
      suppressClickIdRef.current = session.ingredient.id;
      if (suppressClickTimerRef.current !== null) window.clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = window.setTimeout(() => {
        suppressClickTimerRef.current = null;
        if (suppressClickIdRef.current === session.ingredient.id) suppressClickIdRef.current = null;
      }, 0);
      const point = commit ? resolvePhysicalDrop?.(clientX, clientY) : null;
      if (point && onPhysicalDrop) {
        onPhysicalDrop(session.ingredient, point);
        announce(`${session.ingredient.nameJa}をピザに置きました`);
      } else {
        announce(`${session.ingredient.nameJa}の配置をキャンセルしました`);
      }
    }
    clearSession();
  }

  useEffect(() => {
    finishDragRef.current = finishDrag;
  });

  useEffect(() => {
    function handleWindowPointerUp(event: PointerEvent) {
      finishDragRef.current(event.pointerId, event.clientX, event.clientY, true);
    }
    function handleWindowPointerCancel(event: PointerEvent) {
      finishDragRef.current(event.pointerId, event.clientX, event.clientY, false);
    }
    function abort() {
      const session = sessionRef.current;
      if (session) finishDragRef.current(session.pointerId, 0, 0, false);
    }
    function handleVisibility() {
      if (document.hidden) abort();
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || !sessionRef.current) return;
      event.preventDefault();
      abort();
    }
    window.addEventListener("pointerup", handleWindowPointerUp);
    window.addEventListener("pointercancel", handleWindowPointerCancel);
    window.addEventListener("blur", abort);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerup", handleWindowPointerUp);
      window.removeEventListener("pointercancel", handleWindowPointerCancel);
      window.removeEventListener("blur", abort);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("keydown", handleKeyDown);
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      const session = sessionRef.current;
      sessionRef.current = null;
      if (session) {
        try {
          session.source.releasePointerCapture(session.pointerId);
        } catch {
          // Capture may already be gone.
        }
      }
      clearScheduledFrame();
    };
    // The window bridge is lifecycle-only; `finishDragRef` keeps `resolvePhysicalDrop` and
    // `onPhysicalDrop` current across rerenders without re-registering listeners mid-drag.
  }, []);

  useEffect(() => {
    const target = contentEndRef.current;
    // jsdom (this project's unit-test DOM, see vitest.config.ts) has no IntersectionObserver;
    // the cue then simply never shows in tests unless a test explicitly stubs it in (see
    // IngredientTray.scrollCue.test.tsx), which is the correct default -- a unit test
    // environment has no real scroll/viewport to reason about anyway.
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setHasMoreBelow(!entry.isIntersecting),
      // W1 I5b-4b: the CTA bar is in-flow *below* this sentinel now (no fixed bar to reserve
      // space for), so the sentinel is intersecting whenever the end of the tray is on screen.
      { rootMargin: "0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!physicalDragEnabled && sessionRef.current) clearSession();
  }, [physicalDragEnabled]);

  useEffect(() => {
    const session = sessionRef.current;
    if (session && selectedIngredientId !== session.ingredient.id) clearSession();
  }, [selectedIngredientId]);

  useEffect(() => {
    if (sessionRef.current) clearSession();
    setPage(0);
    setFamilySelection("all");
  }, [activeCategory]);

  // Issue #396: a family change returns the tray to page 1 and ends any in-flight drag on a chip that just left.
  useEffect(() => {
    if (sessionRef.current) clearSession();
    setPage(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires purely off the family change.
  }, [family]);

  function changeFamily(next: FamilyFilter) {
    if (next === family) return;
    const nextItems = next === "all" ? trayPopulation : applyTrayFamily(trayPopulation, next);
    // Same contract as a page switch (PR #197 review P2): never leave the selection on a chip the filter just hid.
    if (
      selectedIngredientId !== null &&
      trayPopulation.some((i) => i.id === selectedIngredientId) &&
      !nextItems.slice(0, MAX_INGREDIENT_PALETTE_SLOTS).some((i) => i.id === selectedIngredientId)
    ) {
      onClearSelection?.();
    }
    setFamilySelection(next);
  }

  // A page switch unmounts the currently-dragged chip's button element (React reconciles it
  // away once it's no longer in `items`), so any in-flight session on it must end the same way
  // switching category already does -- otherwise its pointer capture and window listeners would
  // keep tracking a session bound to a chip no longer on screen.
  useEffect(() => {
    if (sessionRef.current) clearSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires purely off the page change.
  }, [currentPage]);

  useEffect(() => {
    if (sessionRef.current) clearSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires purely off the token bump.
  }, [resetToken]);

  useEffect(() => {
    if (sessionRef.current) clearSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires purely off the token bump.
  }, [makingStepToken]);

  function goToPage(next: number) {
    const target = Math.max(0, Math.min(pageCount - 1, next));
    if (target === currentPage) return;
    const targetItems = requiredItems.slice(
      target * MAX_INGREDIENT_PALETTE_SLOTS,
      (target + 1) * MAX_INGREDIENT_PALETTE_SLOTS,
    );
    // PR #197 review (P2): never leave the active selection on a page the player just left.
    if (
      selectedIngredientId !== null &&
      requiredItems.some((i) => i.id === selectedIngredientId) &&
      !targetItems.some((i) => i.id === selectedIngredientId)
    ) {
      onClearSelection?.();
    }
    setPage(target);
  }

  function isDraggable(ingredient: Ingredient): boolean {
    return physicalDragEnabled && draggableIngredientIds.includes(ingredient.id);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLButtonElement>, ingredient: Ingredient) {
    if (!isDraggable(ingredient) || !event.isPrimary || sessionRef.current) return;
    sessionRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      ingredient,
      source: event.currentTarget,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    };
    setGrabbedId(ingredient.id);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Window listeners finish the gesture if capture is unavailable.
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    if (!session.dragging) {
      if (!hasPieceDragIntent(
        session.startX,
        session.startY,
        event.clientX,
        event.clientY,
        session.pointerType,
      )) return;
      session.dragging = true;
      onSelectIngredient(session.ingredient);
    }
    event.preventDefault();
    schedulePreview(event.clientX, event.clientY);
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    finishDrag(event.pointerId, event.clientX, event.clientY, true);
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLButtonElement>) {
    finishDrag(event.pointerId, event.clientX, event.clientY, false);
  }

  function handleLostPointerCapture(event: ReactPointerEvent<HTMLButtonElement>) {
    const session = sessionRef.current;
    if (session?.pointerId === event.pointerId) finishDrag(event.pointerId, 0, 0, false);
  }

  function handleClick(event: ReactMouseEvent<HTMLButtonElement>, ingredient: Ingredient) {
    if (suppressClickIdRef.current === ingredient.id) {
      event.preventDefault();
      suppressClickIdRef.current = null;
      return;
    }
    if (sessionRef.current) {
      event.preventDefault();
      return;
    }
    onSelectIngredient(ingredient);
    if (isDraggable(ingredient)) {
      announce(`${ingredient.nameJa}を選びました。ピザをタップして置けます`);
    }
  }

  // Issue #86 (Inventory表示): read-only display of the EP1/EP3 Stock Gate's own state --
  // `canPlaceIngredient`/`remainingStock` are the exact same functions CONFIRM_MAKING_STEP's
  // sibling actions (APPLY_SAUCE/COMMIT_SAUCE_DISPENSE/PLACE_TOPPING) already gate placement on
  // (src/state/gameReducer.ts), never a re-implementation. A disabled chip's `disabled`
  // attribute keeps it out of both click and pointer-drag activation (matching the pre-existing
  // locked-tab pattern), so an out-of-stock ingredient can never even be *selected* here -- but
  // the reducer's own gate remains the sole real enforcement either way (this only spares the
  // player a doomed placement attempt).
  function renderChip(ingredient: Ingredient) {
    const stock = remainingStock(ingredient, inventory, starterStock);
    // Before the bake the chip reads "stock - pieces already placed" (../logic/trayStockDisplay.ts: display only, follows 「1つ戻す」, 0 exactly when the gate refuses).
    // FINISH keeps its own `あと a/b` below, which is built from the persisted stock; an unlimited ingredient is unchanged.
    const shownStock = finish ? stock : trayStockDisplay(ingredient, inventory, pizza, starterStock);
    const placeable = finish
      ? canPlacePostBakeIngredient(ingredient, inventory, pizza, starterStock)
      : canPlaceIngredient(ingredient, inventory, pizza, starterStock);
    const postPlaced = finish
      ? pizza.toppings.filter((t) => t.stage === "post" && t.ingredientId === ingredient.id).length
      : 0;
    // FINISH: the stock is the post-bake stock and only FINISH pieces count against it, so "あと" is what is still placeable.
    const placeableLeft =
      finish && stock !== "UNLIMITED"
        ? Math.max(0, stock - postPlaced)
        : null;
    // Issue #944 Phase 5 (F-8): only the chips that carry the 「後乗せ」 mark get the `--known-late` modifier (the mark's
    // containing block). The other chips stay unpositioned, so they never paint over the family filter's 44px target.
    const knownLate = finish && !!knownLateIngredientIds?.includes(ingredient.id);
    const needed =
      showNeededCount && ingredient.category !== "sauce"
        ? recipeMaterials(recipe).find((m) => m.ingredientId === ingredient.id && m.phase === (finish ? "POST_BAKE" : "PRE_BAKE"))?.minCount
        : undefined;
    const placed =
      ingredient.category === "sauce"
        ? 0
        : finish
          ? postPlaced
          : countUsedIngredient(pizza, ingredient.id);
    const stockNode =
      placeableLeft !== null ? (
        <span
          className="ingredient-chip__stock ingredient-chip__stock--finish"
          data-testid="finish-stock"
          aria-label={`持っている数${stock}個、あと${placeableLeft}個置ける`}
        >
          {`あと${placeableLeft}/${stock}`}
        </span>
      ) : (
        renderStockBadge(shownStock)
      );
    return (
      <button
        key={ingredient.id}
        type="button"
        className={`ingredient-chip ${
          selectedIngredientId === ingredient.id ? "ingredient-chip--selected" : ""
        } ${isDraggable(ingredient) ? "ingredient-chip--physical" : ""} ${
          grabbedId === ingredient.id ? "ingredient-chip--grabbing" : ""
        } ${!placeable ? "ingredient-chip--disabled" : ""} ${knownLate ? "ingredient-chip--known-late" : ""}`}
        aria-pressed={selectedIngredientId === ingredient.id}
        disabled={!placeable}
        onPointerDown={(event) => handlePointerDown(event, ingredient)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handleLostPointerCapture}
        onClick={(event) => handleClick(event, ingredient)}
      >
        {ingredient.category === "cheese" && !ingredient.iconVisual && !ingredient.pieceVisual ? (
          <span className="ingredient-chip__cheese-slot">
            <IngredientPieceVisual ingredient={ingredient} surface="selection" />
          </span>
        ) : (
          <span className="ingredient-chip__emoji">
            <IngredientGlyph ingredient={ingredient} />
          </span>
        )}
        <span className="ingredient-chip__name">{ingredient.nameJa}</span>
        {knownLate && (
          <span className="ingredient-chip__known-late" data-testid="finish-known-late" aria-label="ヒントでわかった後乗せの材料">
            {SHOP_HINT_LATE_MARK_JA}
          </span>
        )}
        {needed !== undefined ? (
          <span className="ingredient-chip__meta">
            <span
              className={`ingredient-chip__need${placed === needed ? " ingredient-chip__need--met" : placed > needed ? " ingredient-chip__need--over" : ""}`}
              data-testid="chip-need"
              aria-label={`${needed}個必要、いま${placed}個`}
            >
              {`${placed}/${needed}個`}
            </span>
            {stockNode}
          </span>
        ) : showPlacedCount && ingredient.category !== "sauce" && placed > 0 ? (
          <span className="ingredient-chip__meta">
            <span
              className="ingredient-chip__placed"
              data-testid="chip-placed"
              aria-label={`いま${placed}個置いた`}
            >
              {`${placed}個`}
            </span>
            {stockNode}
          </span>
        ) : (
          stockNode
        )}
      </button>
    );
  }

  // PR-A (Issue #167 §9): see `UNLIMITED_STOCK_DISPLAY`'s own doc comment above. Finite stock
  // (`×${stock}`) is identical across every branch -- only the UNLIMITED case varies.
  function renderStockBadge(stock: ReturnType<typeof remainingStock>) {
    if (stock !== "UNLIMITED") {
      if (hideStockCount) return null;
      return <span className="ingredient-chip__stock">{`×${stock}`}</span>;
    }
    if (UNLIMITED_STOCK_DISPLAY === "hidden") return null;
    if (UNLIMITED_STOCK_DISPLAY === "label") {
      return <span className="ingredient-chip__stock ingredient-chip__stock--label">常備</span>;
    }
    return <span className="ingredient-chip__stock">∞</span>;
  }

  // Issue #399: the ONE family filter element; `familyPlacement` only decides where it is mounted (above the tray, or in
  // the utility row), so both placements share the same chips, scroll behaviour, fades and tap targets.
  const familyFilter =
    familyChoices.length > 0 ? (
      <ShelfChipRow
        compact
        options={[
          { id: "all", label: SHELF_ALL_LABEL_JA, ariaLabel: "全ての具材を表示" },
          ...familyChoices.map((id) => {
            const label = ingredientShelfLabel(id) ?? "";
            return { id, label, ariaLabel: `${label}の具材だけ表示` };
          }),
        ]}
        active={family}
        onChange={(id) => changeFamily(id as FamilyFilter)}
        ariaLabel="具材の絞り込み"
        dataAttr="data-tray-family"
      />
    ) : null;
  const familyAbove = familyFilter !== null && familyPlacement === "above";

  return (
    <div className="ingredient-panel">
      {/* Issue #159 P0: no "このピザにおすすめ"/"その他" heading -- this recipe's own required
          ingredients (owned, active category) are the only thing offered, so there is nothing
          left to label as a subset. */}
      {familyAbove ? <div className="tray-family-row">{familyFilter}</div> : null}
      <section className="ingredient-section">
        <div className="ingredient-tray">{items.map((ingredient) => renderChip(ingredient))}</div>
      </section>

      {/* Independent Review P1 (PR #26): only rendered once "Other" actually owns more than
          MAX_INGREDIENT_PALETTE_SLOTS ingredients -- every category today stays exactly as it
          was pre-fix (no nav, no layout change) until a 7th "Other" ingredient in one category is
          actually owned. Page switching, not scrolling, so it never reintroduces the
          single-finger-swipe conflict Fix 2 removed. */}
      {/* W1 I5b-4b: the pager row is always laid out (audit §4, "pager の場所を常に確保する") --
          with one page it keeps its height but is invisible and inert (aria-hidden, disabled
          buttons), so the tray / pager / CTA-bar stack has the same height with 6 or 22
          ingredients and nothing moves when a category gains a second page. */}
      {familyFilter !== null && !familyAbove ? (
        // Issue #396: the family chips share the utility row with the pager (no new row, no height change). The pager keeps its place, idle (invisible, inert), when the filtered list fits one page.
        <div className="ingredient-page-nav ingredient-page-nav--with-family">
          {familyFilter}
          <div
            className={`ingredient-page-nav__pager${pageCount > 1 ? "" : " ingredient-page-nav__pager--idle"}`}
            role={pageCount > 1 ? "group" : undefined}
            aria-label={pageCount > 1 ? "素材ページ切り替え" : undefined}
            aria-hidden={pageCount > 1 ? undefined : true}
          >
            <button
              type="button"
              className="ingredient-page-nav__button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 0}
              tabIndex={pageCount > 1 ? undefined : -1}
              aria-label="前のページ"
            >
              <UiIcon name="chevronLeft" size="text" />
            </button>
            <span className="ingredient-page-nav__label">
              {currentPage + 1} / {pageCount}
            </span>
            <button
              type="button"
              className="ingredient-page-nav__button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === pageCount - 1}
              tabIndex={pageCount > 1 ? undefined : -1}
              aria-label="次のページ"
            >
              <UiIcon name="chevronRight" size="text" />
            </button>
          </div>
        </div>
      ) : pageCount > 1 || reservePagerRow ? (
        // The utility row holds the pager alone. One page: the row keeps its height but is invisible and inert (its pager
        // is an aria-hidden placeholder), so the tray / pager / CTA-bar stack never moves.
        <div
          className={`ingredient-page-nav ingredient-page-nav--row${pageCount > 1 ? "" : " ingredient-page-nav--placeholder"}`}
          aria-hidden={pageCount > 1 ? undefined : true}
        >
          {pageCount > 1 ? (
            <div className="ingredient-page-nav__pager" role="group" aria-label="素材ページ切り替え">
              <button
                type="button"
                className="ingredient-page-nav__button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 0}
                aria-label="前のページ"
              >
                <UiIcon name="chevronLeft" size="text" />
              </button>
              <span className="ingredient-page-nav__label">
                {currentPage + 1} / {pageCount}
              </span>
              <button
                type="button"
                className="ingredient-page-nav__button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === pageCount - 1}
                aria-label="次のページ"
              >
                <UiIcon name="chevronRight" size="text" />
              </button>
            </div>
          ) : (
            <div className="ingredient-page-nav__pager" aria-hidden="true">
              <button type="button" className="ingredient-page-nav__button" disabled tabIndex={-1}>
                <UiIcon name="chevronLeft" size="text" />
              </button>
              <span className="ingredient-page-nav__label">1 / 1</span>
              <button type="button" className="ingredient-page-nav__button" disabled tabIndex={-1}>
                <UiIcon name="chevronRight" size="text" />
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* Visual Polish 1A (Ingredient Tray Overflow, P1-1): the true end of this panel's
          in-flow content -- see this ref's own doc comment above and `.ingredient-panel__
          content-end` in App.css. Always rendered (zero height, aria-hidden) so the observer
          has one stable node to watch across category/page changes. */}
      <div ref={contentEndRef} className="ingredient-panel__content-end" aria-hidden="true" />
      {hasMoreBelow && (
        <div className="ingredient-scroll-cue" aria-hidden="true">
          <span className="ingredient-scroll-cue__chevron">
            <UiIcon name="chevronDown" size="text" />
          </span>
        </div>
      )}

      {preview && (
        <div
          className={`piece-drag-preview piece-drag-preview--${preview.ingredient.id} ${
            preview.valid ? "piece-drag-preview--valid" : ""
          }`}
          style={{ left: preview.x, top: preview.y }}
          aria-hidden="true"
        >
          {preview.ingredient.category === "cheese" ? (
            <IngredientPieceVisual ingredient={preview.ingredient} surface="selection" />
          ) : (
            <span className="piece-drag-preview__emoji">
              <IngredientGlyph ingredient={preview.ingredient} />
            </span>
          )}
        </div>
      )}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        <span key={announcement.sequence}>{announcement.text}</span>
      </span>
    </div>
  );
}
