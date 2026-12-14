import { t } from "../i18n";

/**
 * Share images, PR-1 of 3 (docs/design/TETO_SHARE-IMAGES_1.0.md): what goes on a share picture, decided apart from drawing it.
 *
 * Two pictures, both portrait 3:4 at 1080x1440:
 * - the discovery card (発見カード): the baked pizza, its name, no ingredient list;
 * - the result share (結果画面シェア): the baked pizza, the recipe name, and under it one line of ★ x5 and the points.
 * Each has a spoiler-free (ネタバレなし) form: the name and the pizza are hidden; on the result share the ★ and the points stay.
 * Nothing here reads game state: the caller passes the recipe name, ★ and points it already shows on the screen.
 */

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1440;
export const SHARE_MAX_STARS = 5;

export type ShareCardKind = "discovery" | "result";

export type ShareCardInput =
  | { readonly kind: "discovery"; readonly recipeNameJa: string; readonly spoilerFree: boolean }
  | {
      readonly kind: "result";
      readonly recipeNameJa: string;
      /** the ★ the result screen shows (clamped to 0..5) */
      readonly stars: number;
      /** the total the result screen shows; null when that screen shows none */
      readonly total: number | null;
      readonly spoilerFree: boolean;
    };

/** The ★ line under the name: `filled` gold ★, then `5 - filled` pale ☆, then the points text when there is a total. */
export interface ShareRatingLine {
  readonly filled: number;
  readonly empty: number;
  readonly pointsText: string | null;
}

export interface ShareCardModel {
  readonly kind: ShareCardKind;
  readonly width: number;
  readonly height: number;
  readonly spoilerFree: boolean;
  /** the line above the pizza (discovery card only) */
  readonly heading: string | null;
  /** the recipe name, or 「？？？」 when spoiler-free */
  readonly title: string;
  /** false: the pizza is covered (spoiler-free) */
  readonly showPizza: boolean;
  /** the ★ line (result share only, also when spoiler-free) */
  readonly rating: ShareRatingLine | null;
  readonly footer: string;
}

export function buildShareCardModel(input: ShareCardInput): ShareCardModel {
  const hide = input.spoilerFree;
  const base = {
    kind: input.kind,
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    spoilerFree: hide,
    title: hide ? t("share.hiddenName") : input.recipeNameJa,
    showPizza: !hide,
    footer: t("share.gameTitle"),
  };
  if (input.kind === "discovery") return { ...base, heading: t("share.discoveryHeading"), rating: null };
  return { ...base, heading: null, rating: ratingLine(input.stars, input.total) };
}

export function ratingLine(stars: number, total: number | null): ShareRatingLine {
  const filled = Number.isFinite(stars) ? Math.max(0, Math.min(SHARE_MAX_STARS, Math.round(stars))) : 0;
  return {
    filled,
    empty: SHARE_MAX_STARS - filled,
    pointsText: total === null || !Number.isFinite(total) ? null : t("share.points", { n: Math.round(total) }),
  };
}
