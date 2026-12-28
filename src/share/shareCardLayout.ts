import { SHARE_CARD_HEIGHT, SHARE_CARD_WIDTH, type ShareCardKind } from "./shareCardModel";

/**
 * Where each part of a share picture sits on the 1080x1440 canvas (PR-1 of 3, docs/design/TETO_SHARE-IMAGES_1.0.md).
 * Pure numbers and a text-fitting rule, so they can be tested without a canvas.
 */

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ShareCardLayout {
  /** the inner panel the content sits on */
  readonly panel: Box;
  /** baseline of the heading (discovery card only) */
  readonly headingBaseline: number | null;
  /** the square the pizza (or its cover) is fitted into */
  readonly pizza: Box;
  /** baseline of the (first line of the) recipe name */
  readonly titleBaseline: number;
  /** baseline of the ★ line (result share only) */
  readonly ratingBaseline: number | null;
  readonly footerBaseline: number;
  /** widest any centred text line may be */
  readonly textMaxWidth: number;
}

export const SHARE_FONT_FAMILY = `"Hiragino Maru Gothic ProN", "Yu Gothic", "Rounded Mplus 1c", "Noto Sans CJK JP", system-ui, sans-serif`;

export const SHARE_TEXT = {
  heading: { size: 72, color: "#6b4226" },
  title: { maxSize: 84, minSize: 52, color: "#4a2c17" },
  stars: { size: 88, filled: "#f2b705", empty: "#e0d0ac" },
  points: { size: 76, color: "#6b4226" },
  footer: { size: 40, color: "#9a7650" },
} as const;

/** The space between the ★ and the points on the one ★ line. */
export const RATING_GAP = 36;

const PIZZA_SIZE = 860;
const MARGIN = 40;

export function layoutShareCard(kind: ShareCardKind): ShareCardLayout {
  const panel = { x: MARGIN, y: MARGIN, width: SHARE_CARD_WIDTH - MARGIN * 2, height: SHARE_CARD_HEIGHT - MARGIN * 2 };
  const pizzaX = (SHARE_CARD_WIDTH - PIZZA_SIZE) / 2;
  const common = { panel, textMaxWidth: SHARE_CARD_WIDTH - 120, footerBaseline: 1370 };
  if (kind === "discovery") {
    return {
      ...common,
      headingBaseline: 175,
      pizza: { x: pizzaX, y: 235, width: PIZZA_SIZE, height: PIZZA_SIZE },
      titleBaseline: 1205,
      ratingBaseline: null,
    };
  }
  return {
    ...common,
    headingBaseline: null,
    pizza: { x: pizzaX, y: 120, width: PIZZA_SIZE, height: PIZZA_SIZE },
    titleBaseline: 1110,
    ratingBaseline: 1235,
  };
}

/** Fits `src` (its own width x height) inside `box`, keeping its shape, centred. */
export function containBox(srcWidth: number, srcHeight: number, box: Box): Box {
  if (
    !Number.isFinite(srcWidth) ||
    !Number.isFinite(srcHeight) ||
    srcWidth <= 0 ||
    srcHeight <= 0 ||
    !Number.isFinite(box.width) ||
    !Number.isFinite(box.height) ||
    box.width <= 0 ||
    box.height <= 0
  ) {
    return box;
  }
  const scale = Math.min(box.width / srcWidth, box.height / srcHeight);
  const width = srcWidth * scale;
  const height = srcHeight * scale;
  return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
}

/** `measure(text, size)` is the drawn width of `text` at font size `size`. */
export type MeasureText = (text: string, size: number) => number;

export interface FittedText {
  readonly lines: readonly string[];
  readonly size: number;
}

/**
 * The recipe name at the largest size (maxSize down to minSize) that fits `maxWidth` on one line. A name too long even at minSize is
 * split into two lines at the break nearest its middle (after 「・」 or a space when it has one), each line fitted at one common size.
 */
export function fitTitle(text: string, measure: MeasureText, maxWidth: number, maxSize: number, minSize: number): FittedText {
  const safeMin = Number.isFinite(minSize) && minSize > 0 ? minSize : SHARE_TEXT.title.minSize;
  const safeMax = Number.isFinite(maxSize) && maxSize > 0 ? Math.max(safeMin, maxSize) : Math.max(safeMin, SHARE_TEXT.title.maxSize);
  const fallbackSize = Math.max(1, Math.floor(safeMin * 0.75));
  const oneLine = largestFitting([text], measure, maxWidth, safeMax, safeMin);
  if (oneLine !== null) return { lines: [text], size: oneLine };
  const lines = splitInTwo(text);
  const twoLines = largestFitting(lines, measure, maxWidth, safeMax, fallbackSize);
  return { lines, size: twoLines ?? fallbackSize };
}

function largestFitting(lines: readonly string[], measure: MeasureText, maxWidth: number, maxSize: number, minSize: number): number | null {
  if (!Number.isFinite(maxWidth) || maxWidth <= 0 || !Number.isFinite(maxSize) || !Number.isFinite(minSize) || maxSize < minSize) {
    return null;
  }
  for (let size = maxSize; size >= minSize; size -= 2) {
    if (lines.every((line) => measure(line, size) <= maxWidth)) return size;
  }
  return null;
}

export function splitInTwo(text: string): [string, string] {
  const chars = Array.from(text);
  if (chars.length < 2) return [text, ""];
  const middle = chars.length / 2;
  let best = Math.round(middle);
  let bestScore = Number.POSITIVE_INFINITY;
  chars.forEach((ch, i) => {
    if (ch !== "・" && ch !== " " && ch !== "　") return;
    const at = i + 1; // break after the separator
    const score = Math.abs(at - middle);
    if (at < chars.length && score < bestScore) {
      best = at;
      bestScore = score;
    }
  });
  return [chars.slice(0, best).join("").trimEnd(), chars.slice(best).join("").trimStart()];
}

const safeNonNegative = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** The ★ line drawn as one centred row: where its three runs start, left to right. */
export function layoutRatingRow(
  widths: { readonly filled: number; readonly empty: number; readonly points: number },
  centerX: number,
): { readonly filledX: number; readonly emptyX: number; readonly pointsX: number; readonly total: number } {
  const filled = safeNonNegative(widths.filled);
  const empty = safeNonNegative(widths.empty);
  const points = safeNonNegative(widths.points);
  const safeCenterX = Number.isFinite(centerX) ? centerX : 0;
  const gap = points > 0 ? RATING_GAP : 0;
  const total = filled + empty + gap + points;
  const filledX = safeCenterX - total / 2;
  return { filledX, emptyX: filledX + filled, pointsX: filledX + filled + empty + gap, total };
}
