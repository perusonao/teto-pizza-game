/**
 * App-level screen & modal navigation state and browser History API serialization (Issue #1038).
 *
 * Keeps URLs untouched (no pathname/query/hash rewrite, so GitHub Pages base paths and `?dev=` /
 * `?progression=` params never break) while pushing real `history.state` entries so the browser
 * Back button and iPhone Safari edge swipe-back return naturally across tabs, sub-screens, and
 * dismissible modals.
 */
import { t } from "../i18n";


export type HomeTab = "HOME" | "CHANGELOG" | "SHOP" | "SETTINGS";

export type AppScreen = HomeTab | "REGULARS" | "PIZZA_SELECT" | "GAME" | "DINNER" | "ORDER_BOARD" | "LUNCH_RUSH";

export type GlobalOverlay = "DEX" | "SHOP" | "INVENTORY" | "SETTINGS" | "CHANGELOG" | "RANKING" | null;

export type ShopReturnTarget =
  | { kind: "ORDER_BOARD" }
  | { kind: "DEX"; screen: AppScreen }
  | { kind: "SCREEN"; screen: AppScreen; label: string };

/** A view a screen opens over itself that browser Back must close first (#1221). */
export type SubView = "REGULARS_BOOK" | "MENU_SLOTS" | "SUPPLY_SLOTS";

export interface NavSnapshot {
  screen: AppScreen;
  overlay: GlobalOverlay;
  shopHighlightIds?: readonly string[];
  shopReturn?: ShopReturnTarget | null;
  sub?: SubView;
}

export interface TetoHistoryState {
  tetoNav: true;
  seq: number;
  parentSeq: number | null;
  snapshot: NavSnapshot;
}

const VALID_SCREENS: ReadonlySet<string> = new Set<AppScreen>([
  "HOME",
  "CHANGELOG",
  "SHOP",
  "SETTINGS",
  "REGULARS",
  "PIZZA_SELECT",
  "GAME",
  "DINNER",
  "ORDER_BOARD",
  "LUNCH_RUSH",
]);

const VALID_OVERLAYS: ReadonlySet<string> = new Set<Exclude<GlobalOverlay, null>>([
  "DEX",
  "SHOP",
  "INVENTORY",
  "SETTINGS",
  "CHANGELOG",
  "RANKING",
]);

const VALID_SUB_VIEWS: ReadonlySet<string> = new Set<SubView>(["REGULARS_BOOK", "MENU_SLOTS", "SUPPLY_SLOTS"]);

export function isHomeTab(screen: AppScreen): screen is HomeTab {
  return screen === "HOME" || screen === "CHANGELOG" || screen === "SHOP" || screen === "SETTINGS";
}

export function buildHistoryState(
  seq: number,
  parentSeq: number | null,
  snapshot: NavSnapshot,
): TetoHistoryState {
  return {
    tetoNav: true,
    seq,
    parentSeq,
    snapshot: {
      screen: snapshot.screen,
      overlay: snapshot.overlay,
      ...(snapshot.shopHighlightIds && snapshot.shopHighlightIds.length > 0
        ? { shopHighlightIds: [...snapshot.shopHighlightIds] }
        : {}),
      ...(snapshot.shopReturn ? { shopReturn: snapshot.shopReturn } : {}),
      ...(snapshot.sub ? { sub: snapshot.sub } : {}),
    },
  };
}

function parseShopReturn(raw: unknown): ShopReturnTarget | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.kind === "ORDER_BOARD") return { kind: "ORDER_BOARD" };
  if (obj.kind === "DEX" && typeof obj.screen === "string" && VALID_SCREENS.has(obj.screen)) {
    return { kind: "DEX", screen: obj.screen as AppScreen };
  }
  if (
    obj.kind === "SCREEN" &&
    typeof obj.screen === "string" &&
    VALID_SCREENS.has(obj.screen) &&
    typeof obj.label === "string" &&
    obj.label.length > 0
  ) {
    return { kind: "SCREEN", screen: obj.screen as AppScreen, label: obj.label };
  }
  return null;
}

export function parseHistoryState(raw: unknown): TetoHistoryState | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.tetoNav !== true) return null;
  if (typeof obj.seq !== "number" || !Number.isInteger(obj.seq) || obj.seq < 0) return null;
  const parentSeq =
    obj.parentSeq === null || (typeof obj.parentSeq === "number" && Number.isInteger(obj.parentSeq) && obj.parentSeq >= 0)
      ? obj.parentSeq
      : null;
  const snap = obj.snapshot;
  if (!snap || typeof snap !== "object") return null;
  const snapObj = snap as Record<string, unknown>;
  if (typeof snapObj.screen !== "string" || !VALID_SCREENS.has(snapObj.screen)) return null;
  const overlay: GlobalOverlay =
    snapObj.overlay === null
      ? null
      : typeof snapObj.overlay === "string" && VALID_OVERLAYS.has(snapObj.overlay)
        ? (snapObj.overlay as GlobalOverlay)
        : null;
  const shopHighlightIds = Array.isArray(snapObj.shopHighlightIds)
    ? snapObj.shopHighlightIds.filter((id): id is string => typeof id === "string")
    : [];
  const shopReturn = parseShopReturn(snapObj.shopReturn);
  const subView = typeof snapObj.sub === "string" && VALID_SUB_VIEWS.has(snapObj.sub) ? (snapObj.sub as SubView) : undefined;
  return {
    tetoNav: true,
    seq: obj.seq,
    parentSeq,
    snapshot: {
      screen: snapObj.screen as AppScreen,
      overlay,
      ...(shopHighlightIds.length > 0 ? { shopHighlightIds } : {}),
      ...(shopReturn ? { shopReturn } : {}),
      ...(subView ? { sub: subView } : {}),
    },
  };
}

export function shopBackLabelFor(target: ShopReturnTarget | null): string | null {
  if (!target) return null;
  switch (target.kind) {
    case "ORDER_BOARD":
      return t("stateCopy.navigation.backToOrders");
    case "DEX":
      return t("stateCopy.navigation.backToDex");
    case "SCREEN":
      return target.label;
  }
}

export function snapshotsEqual(a: NavSnapshot, b: NavSnapshot): boolean {
  if (a.screen !== b.screen) return false;
  if (a.overlay !== b.overlay) return false;
  if (a.sub !== b.sub) return false;
  const aIds = a.shopHighlightIds ?? [];
  const bIds = b.shopHighlightIds ?? [];
  if (aIds.length !== bIds.length || aIds.some((id, i) => id !== bIds[i])) return false;
  const aRet = a.shopReturn ?? null;
  const bRet = b.shopReturn ?? null;
  if (aRet === bRet) return true;
  if (!aRet || !bRet || aRet.kind !== bRet.kind) return false;
  if (aRet.kind === "ORDER_BOARD") return true;
  if (aRet.kind === "DEX" && bRet.kind === "DEX") return aRet.screen === bRet.screen;
  if (aRet.kind === "SCREEN" && bRet.kind === "SCREEN") return aRet.screen === bRet.screen && aRet.label === bRet.label;
  return false;
}
