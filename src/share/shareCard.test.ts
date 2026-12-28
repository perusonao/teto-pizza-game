import { describe, expect, it } from "vitest";
import { buildShareCardModel, ratingLine, SHARE_CARD_HEIGHT, SHARE_CARD_WIDTH } from "./shareCardModel";
import { containBox, fitTitle, layoutRatingRow, layoutShareCard, splitInTwo } from "./shareCardLayout";
import { drawShareCard, type CardContext } from "./renderShareCard";

/** A 2D context stand-in that records what is drawn. Text width = 1 per character x size. */
function recordingContext() {
  const texts: { text: string; x: number; y: number; font: string; fill: unknown }[] = [];
  const images: { image: unknown; x: number; y: number; w: number; h: number }[] = [];
  const ctx = {
    fillStyle: "" as unknown,
    strokeStyle: "" as unknown,
    lineWidth: 1,
    font: "10px x",
    textAlign: "start",
    textBaseline: "alphabetic",
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetY: 0,
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    arcTo() {},
    ellipse() {},
    fill() {},
    stroke() {},
    fillRect() {},
    fillText(text: string, x: number, y: number) {
      texts.push({ text, x, y, font: ctx.font, fill: ctx.fillStyle });
    },
    measureText(text: string) {
      const size = Number(/(\d+)px/.exec(ctx.font)?.[1] ?? 10);
      return { width: Array.from(text).length * size } as TextMetrics;
    },
    drawImage(image: unknown, x: number, y: number, w: number, h: number) {
      images.push({ image, x, y, w, h });
    },
  };
  return { ctx: ctx as unknown as CardContext, texts, images };
}

const pizza = { width: 400, height: 400, tag: "pizza" } as unknown as HTMLCanvasElement;
const teto = { width: 100, height: 120, tag: "teto" } as unknown as HTMLImageElement;

describe("share card model", () => {
  it("is portrait 3:4 at 1080x1440 for both kinds", () => {
    expect(SHARE_CARD_WIDTH / SHARE_CARD_HEIGHT).toBe(3 / 4);
    for (const m of [
      buildShareCardModel({ kind: "discovery", recipeNameJa: "マルゲリータ", spoilerFree: false }),
      buildShareCardModel({ kind: "result", recipeNameJa: "マルゲリータ", stars: 4, total: 87, spoilerFree: false }),
    ]) {
      expect([m.width, m.height]).toEqual([1080, 1440]);
    }
  });

  it("discovery card: heading, pizza and name, no ★ line (no ingredients anywhere)", () => {
    const m = buildShareCardModel({ kind: "discovery", recipeNameJa: "ペスト・ポッロ", spoilerFree: false });
    expect(m).toMatchObject({ heading: "新しいピザを発見！", title: "ペスト・ポッロ", showPizza: true, rating: null });
    expect(Object.keys(m)).not.toContain("ingredients");
  });

  it("discovery card, spoiler-free: name and pizza hidden", () => {
    const m = buildShareCardModel({ kind: "discovery", recipeNameJa: "ペスト・ポッロ", spoilerFree: true });
    expect(m).toMatchObject({ title: "？？？", showPizza: false, spoilerFree: true });
    expect(JSON.stringify(m)).not.toContain("ペスト");
  });

  it("result share: name, then ★ x5 and the points on one line", () => {
    const m = buildShareCardModel({ kind: "result", recipeNameJa: "マルゲリータ", stars: 4, total: 86.6, spoilerFree: false });
    expect(m).toMatchObject({ heading: null, title: "マルゲリータ", showPizza: true, rating: { filled: 4, empty: 1, pointsText: "87点" } });
  });

  it("result share, spoiler-free: name and pizza hidden, ★ and points kept", () => {
    const m = buildShareCardModel({ kind: "result", recipeNameJa: "マルゲリータ", stars: 3, total: 72, spoilerFree: true });
    expect(m).toMatchObject({ title: "？？？", showPizza: false, rating: { filled: 3, empty: 2, pointsText: "72点" } });
    expect(JSON.stringify(m)).not.toContain("マルゲリータ");
  });

  it("★ are clamped to 0..5 and a missing total drops the points", () => {
    expect(ratingLine(7, 100)).toEqual({ filled: 5, empty: 0, pointsText: "100点" });
    expect(ratingLine(-1, null)).toEqual({ filled: 0, empty: 5, pointsText: null });
    expect(ratingLine(Number.NaN, Number.NaN)).toEqual({ filled: 0, empty: 5, pointsText: null });
  });
});

describe("share card layout", () => {
  it("keeps every part inside the canvas, in reading order", () => {
    for (const kind of ["discovery", "result"] as const) {
      const l = layoutShareCard(kind);
      expect(l.pizza.x).toBeGreaterThanOrEqual(l.panel.x);
      expect(l.pizza.x + l.pizza.width).toBeLessThanOrEqual(l.panel.x + l.panel.width);
      if (l.headingBaseline !== null) expect(l.headingBaseline).toBeLessThan(l.pizza.y);
      expect(l.titleBaseline).toBeGreaterThan(l.pizza.y + l.pizza.height);
      if (l.ratingBaseline !== null) expect(l.ratingBaseline).toBeGreaterThan(l.titleBaseline);
      expect(l.footerBaseline).toBeGreaterThan(l.ratingBaseline ?? l.titleBaseline);
      expect(l.footerBaseline).toBeLessThan(l.panel.y + l.panel.height);
    }
  });

  it("fits a picture inside a box without changing its shape", () => {
    expect(containBox(200, 100, { x: 0, y: 0, width: 400, height: 400 })).toEqual({ x: 0, y: 100, width: 400, height: 200 });
  });

  const measure = (text: string, size: number) => Array.from(text).length * size;

  it("fits a short name at the largest size, a longer one smaller", () => {
    expect(fitTitle("マルゲリータ", measure, 960, 84, 52)).toEqual({ lines: ["マルゲリータ"], size: 84 });
    const long = fitTitle("ペスト・ブッラータピザ", measure, 960, 84, 52); // 11 chars
    expect(long.lines).toHaveLength(1);
    expect(long.size * 11).toBeLessThanOrEqual(960);
  });

  it("splits a name too long for one line in two, at 「・」 near the middle", () => {
    const fitted = fitTitle("ピッツァ・アッラ・クルダイオーラ・スペチャーレ", measure, 960, 84, 52);
    expect(fitted.lines).toEqual(["ピッツァ・アッラ・", "クルダイオーラ・スペチャーレ"]);
    for (const line of fitted.lines) expect(measure(line, fitted.size)).toBeLessThanOrEqual(960);
    expect(splitInTwo("アッラ・クルダイオーラ")).toEqual(["アッラ・", "クルダイオーラ"]);
    expect(splitInTwo("あいうえおかきく")).toEqual(["あいうえ", "おかきく"]);
  });

  it("centres the ★ line as one row", () => {
    const row = layoutRatingRow({ filled: 400, empty: 100, points: 164 }, 540);
    expect(row.total).toBe(400 + 100 + 36 + 164);
    expect(row.filledX).toBe(540 - row.total / 2);
    expect(row.pointsX).toBe(row.filledX + 536);
  });

  it("containBox falls back to box when src or box dimensions are non-finite or non-positive", () => {
    const box = { x: 10, y: 20, width: 400, height: 400 };
    expect(containBox(Number.NaN, 100, box)).toEqual(box);
    expect(containBox(Number.POSITIVE_INFINITY, 100, box)).toEqual(box);
    expect(containBox(200, Number.NEGATIVE_INFINITY, box)).toEqual(box);
    expect(containBox(200, 100, { x: 10, y: 20, width: Number.NaN, height: 400 })).toEqual({
      x: 10,
      y: 20,
      width: Number.NaN,
      height: 400,
    });
  });

  it("fitTitle returns a finite positive size when maxWidth/maxSize/minSize are non-finite or non-positive", () => {
    const nanSize = fitTitle("マルゲリータ", measure, 960, Number.NaN, Number.NaN);
    expect(Number.isFinite(nanSize.size)).toBe(true);
    expect(nanSize.size).toBeGreaterThan(0);

    const infMax = fitTitle("マルゲリータ", measure, 960, Number.POSITIVE_INFINITY, 52);
    expect(Number.isFinite(infMax.size)).toBe(true);
    expect(infMax.size).toBeGreaterThan(0);

    const nanWidth = fitTitle("マルゲリータ", measure, Number.NaN, 84, 52);
    expect(Number.isFinite(nanWidth.size)).toBe(true);
    expect(nanWidth.size).toBeGreaterThan(0);
  });

  it("layoutRatingRow sanitizes non-finite or negative widths and non-finite centerX", () => {
    const row = layoutRatingRow({ filled: Number.NaN, empty: -50, points: Number.POSITIVE_INFINITY }, Number.NaN);
    expect(row).toEqual({ filledX: 0, emptyX: 0, pointsX: 0, total: 0 });
  });
});

describe("drawShareCard", () => {
  it("result share draws the pizza, the name, ★★★★ ☆ and the points", () => {
    const { ctx, texts, images } = recordingContext();
    drawShareCard(ctx, buildShareCardModel({ kind: "result", recipeNameJa: "マルゲリータ", stars: 4, total: 87, spoilerFree: false }), { pizza, teto });
    expect(images.map((i) => (i.image as { tag: string }).tag)).toEqual(["pizza", "teto"]);
    const pizzaDraw = images[0];
    expect([pizzaDraw.w, pizzaDraw.h]).toEqual([860, 860]);
    expect(texts.map((t) => t.text)).toEqual(["マルゲリータ", "★★★★", "☆", "87点", "てっちゃんのピザ屋さん"]);
    const [name, filled, empty, points] = texts;
    expect(filled.y).toBe(empty.y);
    expect(points.y).toBe(filled.y);
    expect(filled.y).toBeGreaterThan(name.y);
  });

  it("spoiler-free result share never draws the pizza or the name, and keeps ★ and points", () => {
    const { ctx, texts, images } = recordingContext();
    drawShareCard(ctx, buildShareCardModel({ kind: "result", recipeNameJa: "マルゲリータ", stars: 2, total: 55, spoilerFree: true }), { pizza, teto });
    expect(images.map((i) => (i.image as { tag: string }).tag)).toEqual(["teto"]);
    const drawn = texts.map((t) => t.text);
    expect(drawn).not.toContain("マルゲリータ");
    expect(drawn).toEqual(["？", "？？？", "★★", "☆☆☆", "55点", "てっちゃんのピザ屋さん"]);
  });

  it("discovery card draws the heading, pizza and name; spoiler-free hides both", () => {
    const shown = recordingContext();
    drawShareCard(shown.ctx, buildShareCardModel({ kind: "discovery", recipeNameJa: "ペスト・ポッロ", spoilerFree: false }), { pizza });
    expect(shown.images).toHaveLength(1);
    expect(shown.texts.map((t) => t.text)).toEqual(["新しいピザを発見！", "ペスト・ポッロ", "てっちゃんのピザ屋さん"]);

    const hidden = recordingContext();
    drawShareCard(hidden.ctx, buildShareCardModel({ kind: "discovery", recipeNameJa: "ペスト・ポッロ", spoilerFree: true }), { pizza });
    expect(hidden.images).toHaveLength(0);
    expect(hidden.texts.map((t) => t.text)).toEqual(["新しいピザを発見！", "？", "？？？", "てっちゃんのピザ屋さん"]);
  });

  it("a missing pizza picture gets the cover, not an empty space", () => {
    const { ctx, texts, images } = recordingContext();
    drawShareCard(ctx, buildShareCardModel({ kind: "result", recipeNameJa: "マルゲリータ", stars: 5, total: 100, spoilerFree: false }), { pizza: null });
    expect(images).toHaveLength(0);
    expect(texts[0].text).toBe("？");
  });
});
