import tetoImg from "../assets/characters/teto.webp";
import { t } from "../i18n";
import {
  SHARE_FONT_FAMILY,
  SHARE_TEXT,
  containBox,
  fitTitle,
  layoutRatingRow,
  layoutShareCard,
  type Box,
} from "./shareCardLayout";
import type { ShareCardModel } from "./shareCardModel";

/**
 * Draws a share picture (PR-1 of 3, docs/design/TETO_SHARE-IMAGES_1.0.md) on a 1080x1440 canvas: the model decides what is shown,
 * the layout where. `pizza` is the baked pizza already rasterised (./capturePizzaImage.ts), or null; with `model.showPizza` false, or
 * no picture, the pizza place gets a plain round cover with 「？」 -- the same cover the spoiler-free form uses, so a hidden pizza never
 * leaks its shape, toppings or colour.
 */

/** The 2D calls the card uses: an HTMLCanvasElement's context, or a stand-in in a test. */
export type CardContext = Pick<
  CanvasRenderingContext2D,
  | "save"
  | "restore"
  | "beginPath"
  | "closePath"
  | "moveTo"
  | "lineTo"
  | "arc"
  | "arcTo"
  | "ellipse"
  | "fill"
  | "stroke"
  | "fillRect"
  | "fillText"
  | "measureText"
  | "drawImage"
> & {
  fillStyle: CanvasRenderingContext2D["fillStyle"];
  strokeStyle: CanvasRenderingContext2D["strokeStyle"];
  lineWidth: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetY: number;
};

export interface ShareCardImages {
  /** the baked pizza, cut to its own box (transparent around it) */
  readonly pizza: (CanvasImageSource & { readonly width: number; readonly height: number }) | null;
  /** てっちゃん beside the game title in the footer; left out when null */
  readonly teto?: (CanvasImageSource & { readonly width: number; readonly height: number }) | null;
}

const COLORS = {
  background: "#ecd9b4",
  panel: "#fff8ea",
  panelEdge: "#e2c99a",
  plateShadow: "rgba(90, 50, 20, 0.22)",
  cover: "#ead6b0",
  coverEdge: "#d7bb8a",
  coverMark: "#b89466",
} as const;

const font = (size: number, weight = 800) => `${weight} ${size}px ${SHARE_FONT_FAMILY}`;

export function drawShareCard(ctx: CardContext, model: ShareCardModel, images: ShareCardImages): void {
  const layout = layoutShareCard(model.kind);
  const centerX = model.width / 2;

  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, model.width, model.height);
  roundRect(ctx, layout.panel, 48);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  if (model.heading !== null && layout.headingBaseline !== null) {
    ctx.font = font(SHARE_TEXT.heading.size);
    ctx.fillStyle = SHARE_TEXT.heading.color;
    ctx.fillText(model.heading, centerX, layout.headingBaseline);
  }

  if (model.showPizza && images.pizza) drawPizza(ctx, images.pizza, layout.pizza);
  else drawCover(ctx, layout.pizza);

  const measure = (text: string, size: number) => {
    ctx.font = font(size);
    return ctx.measureText(text).width;
  };
  const title = fitTitle(model.title, measure, layout.textMaxWidth, SHARE_TEXT.title.maxSize, SHARE_TEXT.title.minSize);
  ctx.font = font(title.size);
  ctx.fillStyle = SHARE_TEXT.title.color;
  // a two-line name keeps its last line on the usual baseline and grows upwards, so the ★ line below never moves
  const lineHeight = Math.round(title.size * 1.2);
  title.lines.forEach((line, i) => {
    ctx.fillText(line, centerX, layout.titleBaseline - (title.lines.length - 1 - i) * lineHeight);
  });

  if (model.rating !== null && layout.ratingBaseline !== null) drawRating(ctx, model.rating, centerX, layout.ratingBaseline);

  drawFooter(ctx, model.footer, centerX, layout.footerBaseline, images.teto ?? null);
}

function drawPizza(ctx: CardContext, pizza: NonNullable<ShareCardImages["pizza"]>, area: Box): void {
  const box = containBox(pizza.width, pizza.height, area);
  // a soft shadow under the pizza, like a plate on the table
  ctx.save();
  ctx.fillStyle = COLORS.plateShadow;
  ctx.beginPath();
  ctx.ellipse(box.x + box.width / 2, box.y + box.height * 0.96, box.width * 0.42, box.height * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.drawImage(pizza, box.x, box.y, box.width, box.height);
}

function drawCover(ctx: CardContext, area: Box): void {
  const cx = area.x + area.width / 2;
  const cy = area.y + area.height / 2;
  const r = Math.min(area.width, area.height) * 0.44;
  ctx.save();
  ctx.shadowColor = COLORS.plateShadow;
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.cover;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 10;
  ctx.strokeStyle = COLORS.coverEdge;
  ctx.stroke();
  ctx.font = font(Math.round(r * 0.9));
  ctx.fillStyle = COLORS.coverMark;
  ctx.textBaseline = "middle";
  ctx.fillText(t("share.hiddenPizza"), cx, cy);
  ctx.textBaseline = "alphabetic";
}

function drawRating(ctx: CardContext, rating: NonNullable<ShareCardModel["rating"]>, centerX: number, baseline: number): void {
  const filledText = "★".repeat(rating.filled);
  const emptyText = "☆".repeat(rating.empty);
  ctx.font = font(SHARE_TEXT.stars.size);
  const filledW = ctx.measureText(filledText).width;
  const emptyW = ctx.measureText(emptyText).width;
  ctx.font = font(SHARE_TEXT.points.size);
  const pointsW = rating.pointsText ? ctx.measureText(rating.pointsText).width : 0;
  const row = layoutRatingRow({ filled: filledW, empty: emptyW, points: pointsW }, centerX);

  ctx.textAlign = "left";
  ctx.font = font(SHARE_TEXT.stars.size);
  if (filledText) {
    ctx.fillStyle = SHARE_TEXT.stars.filled;
    ctx.fillText(filledText, row.filledX, baseline);
  }
  if (emptyText) {
    ctx.fillStyle = SHARE_TEXT.stars.empty;
    ctx.fillText(emptyText, row.emptyX, baseline);
  }
  if (rating.pointsText) {
    ctx.font = font(SHARE_TEXT.points.size);
    ctx.fillStyle = SHARE_TEXT.points.color;
    ctx.fillText(rating.pointsText, row.pointsX, baseline);
  }
  ctx.textAlign = "center";
}

function drawFooter(
  ctx: CardContext,
  text: string,
  centerX: number,
  baseline: number,
  teto: NonNullable<ShareCardImages["teto"]> | null,
): void {
  ctx.font = font(SHARE_TEXT.footer.size, 700);
  ctx.fillStyle = SHARE_TEXT.footer.color;
  if (!teto) {
    ctx.fillText(text, centerX, baseline);
    return;
  }
  const iconH = 76;
  const iconW = teto.height > 0 ? (teto.width / teto.height) * iconH : iconH;
  const gap = 16;
  const textW = ctx.measureText(text).width;
  const left = centerX - (iconW + gap + textW) / 2;
  ctx.drawImage(teto, left, baseline - iconH + 14, iconW, iconH);
  ctx.textAlign = "left";
  ctx.fillText(text, left + iconW + gap, baseline);
  ctx.textAlign = "center";
}

function roundRect(ctx: CardContext, box: Box, r: number): void {
  const { x, y, width: w, height: h } = box;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A new 1080x1440 canvas with the card drawn on it; null when the browser gives no 2D context. */
export function renderShareCardCanvas(model: ShareCardModel, images: ShareCardImages): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = model.width;
  canvas.height = model.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawShareCard(ctx, model, images);
  return canvas;
}

/** てっちゃん's portrait for the footer (the bundled asset); null when it cannot be loaded. */
export function loadShareTeto(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = tetoImg;
  });
}
