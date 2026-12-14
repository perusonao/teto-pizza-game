import { describe, expect, it } from "vitest";
import { INGREDIENTS } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import { getDinnerMission } from "../mission/dinner/dinnerMission";
import { startDinnerRun } from "../mission/dinner/dinnerRun";
import type { DexEntry } from "./dex";
import type { DinnerAttemptView } from "../mission/dinner/dinnerResultDetection";
import {
  DINNER_PREVIEW_MINIMUM_STARS_PLACEHOLDER,
  dinnerAttemptCopy,
  dinnerLastPizzaLabel,
  dinnerLockedCardProgress,
  dinnerLockedProgressView,
  dinnerStarGap,
  dinnerMissionCardView,
  dinnerReadiness,
  dinnerTargetRowItems,
  formatDinnerClock,
  resolveDinnerDurationMs,
  resolveDinnerMinimumStars,
} from "./dinnerView";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import { dinnerMenuMembership } from "./dinnerProgression";

/** Dinner Mission DM-3 (Issue #242) / DM-3R-2 (Issue #250): the pure view models behind the Dinner screens. */

const ALL_IDS = INGREDIENTS.map((i) => i.id);
const DM_A = getDinnerMission("dm-a")!;
const DM_B = getDinnerMission("dm-b")!;
/** A definition with no limits (the shipped ones carry the shop's): the override paths are for such a mission. */
const UNTIMED = { ...DM_A, timeLimit: { seconds: null }, quality: { minimumStars: null } };
const DM_A_IDS = ["margherita", "bismarck", "breakfast-pizza", "funghi"];
const dexOf = (ids: readonly string[]): DexEntry[] =>
  ids.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }));

describe("resolveDinnerDurationMs (OD-DM3-1)", () => {
  it("production (no override search) has no duration while the mission has no time limit", () => {
    expect(resolveDinnerDurationMs(UNTIMED, "")).toBeNull();
    expect(resolveDinnerDurationMs(UNTIMED, "?missionDuration=30")).toBeNull();
  });

  it("DEV / Preview may inject ?dinnerDuration=<seconds>", () => {
    expect(resolveDinnerDurationMs(UNTIMED, "?dinnerDuration=300")).toBe(300_000);
    // 0.0001 s rounds to 0 ms and 1e306 s overflows to Infinity ms: neither may enable START.
    for (const bad of ["?dinnerDuration=0", "?dinnerDuration=-5", "?dinnerDuration=abc", "?dinnerDuration=", "?dinnerDuration=0.0001", "?dinnerDuration=1e306"]) {
      expect(resolveDinnerDurationMs(UNTIMED, bad), bad).toBeNull();
    }
  });

  it("a mission's own time limit (from DM-5 on) wins over any override", () => {
    expect(resolveDinnerDurationMs({ ...DM_A, timeLimit: { seconds: 240 } }, "?dinnerDuration=5")).toBe(240_000);
  });
});

describe("formatDinnerClock", () => {
  it.each([
    [0, "00:00"],
    [-500, "00:00"],
    [1, "00:01"],
    [59_001, "01:00"],
    [134_000, "02:14"],
    [Number.NaN, "00:00"],
  ])("%d ms -> %s", (ms, text) => expect(formatDinnerClock(ms)).toBe(text));
});

describe("dinnerMissionCardView (privacy)", () => {
  it("a locked card carries counts only -- no target ids or names, discovered or not", () => {
    const card = dinnerMissionCardView(DM_B, dexOf(["margherita", "funghi"]));
    expect(card).toEqual({ missionId: "dm-b", titleJa: "特別注文 2", totalTargets: 4, unlocked: false, undiscoveredCount: 2 });
    const json = JSON.stringify(card);
    for (const r of RECIPES) {
      expect(json, r.id).not.toContain(r.id);
      expect(json, r.id).not.toContain(r.nameJa);
    }
  });

  it("an unlocked card lists its targets by name", () => {
    const card = dinnerMissionCardView(DM_A, dexOf(DM_A_IDS));
    expect(card).toMatchObject({ unlocked: true });
    expect(card.unlocked && card.targets.map((t) => t.nameJa)).toEqual([
      "マルゲリータ",
      "ビスマルク",
      "ブレックファストピザ",
      "フンギ",
    ]);
  });
});

describe("dinnerLockedCardProgress (Issue #982)", () => {
  it("derives completedTargets and remainingTargets from the real menu-membership unlock rule", () => {
    // Brand-new shop save (empty dex): starter margherita is already on menu -> 1/4 + remaining 3.
    const emptyDex: DexEntry[] = [];
    const shop = { ...EMPTY_SHOP_PROGRESS, reputation: 0 };
    const brandNewCard = dinnerMissionCardView(DM_A, emptyDex, dinnerMenuMembership({ dex: emptyDex, shop }));
    if (brandNewCard.unlocked) throw new Error("expected locked");
    expect(dinnerLockedCardProgress(brandNewCard)).toEqual({
      completedTargets: 1,
      totalTargets: 4,
      remainingTargets: 3,
    });

    // Granted menu + discovered targets count consistently with unlock.
    const grantedShop = { ...EMPTY_SHOP_PROGRESS, reputation: 0, grantedMenuRecipeIds: ["funghi"] };
    const grantedDex = dexOf(["bismarck"]);
    const isOnMenu = dinnerMenuMembership({ dex: grantedDex, shop: grantedShop });
    const dmACard = dinnerMissionCardView(DM_A, grantedDex, isOnMenu);
    const dmBCard = dinnerMissionCardView(DM_B, grantedDex, isOnMenu);
    if (dmACard.unlocked || dmBCard.unlocked) throw new Error("expected locked");
    expect(dinnerLockedCardProgress(dmACard)).toEqual({ completedTargets: 3, totalTargets: 4, remainingTargets: 1 });
    expect(dinnerLockedCardProgress(dmBCard)).toEqual({ completedTargets: 2, totalTargets: 4, remainingTargets: 2 });
  });

  it("carries counts only and leaks no recipe identity", () => {
    const card = dinnerMissionCardView(DM_B, dexOf(["margherita", "funghi"]));
    if (card.unlocked) throw new Error("expected locked");
    const progress = dinnerLockedCardProgress(card);
    expect(progress).toEqual({ completedTargets: 2, totalTargets: 4, remainingTargets: 2 });
    const json = JSON.stringify(progress);
    for (const r of RECIPES) {
      expect(json, r.id).not.toContain(r.id);
      expect(json, r.id).not.toContain(r.nameJa);
    }
  });
});

describe("dinnerLockedProgressView (Issue #965)", () => {
  it("returns null once every mission card is unlocked", () => {
    const dex = dexOf([...DM_A_IDS, "melanzane-pizza", "parmigiana-pizza"]);
    const cards = [dinnerMissionCardView(DM_A, dex), dinnerMissionCardView(DM_B, dex)];
    expect(dinnerLockedProgressView(cards, dex)).toBeNull();
  });

  it("picks the closest locked mission (tie-broken by order) and leaks no recipe identity", () => {
    const dex = dexOf(["margherita", "funghi", "bismarck", "marinara", "pepperoni"]);
    const cards = [dinnerMissionCardView(DM_A, dex), dinnerMissionCardView(DM_B, dex)];
    const progress = dinnerLockedProgressView(cards, dex);
    expect(progress).not.toBeNull();
    expect(progress!.nextUnlock).toEqual({
      missionId: "dm-a",
      titleJa: "特別注文 1",
      totalTargets: 4,
      undiscoveredCount: 1,
    });
    expect(progress!.developedCount).toBe(5);
    expect(progress!.stageTotal).toBe(12);
    expect(progress!.stageRemaining).toBe(7);
    expect(progress!.progressPercent).toBe(42);
    expect(progress!.stageTitleJa).toBe("見習い");
    const json = JSON.stringify(progress);
    for (const r of RECIPES) {
      expect(json, r.id).not.toContain(r.id);
      expect(json, r.id).not.toContain(r.nameJa);
    }
  });

  it("switches nextUnlock to 特別注文 2 when 特別注文 1 is already unlocked", () => {
    const dex = dexOf(DM_A_IDS);
    const cards = [dinnerMissionCardView(DM_A, dex), dinnerMissionCardView(DM_B, dex)];
    const progress = dinnerLockedProgressView(cards, dex);
    expect(progress?.nextUnlock).toEqual({
      missionId: "dm-b",
      titleJa: "特別注文 2",
      totalTargets: 4,
      undiscoveredCount: 2,
    });
  });
});

describe("dinnerReadiness", () => {
  const inputs = (inventory: Record<string, number>) => ({ dex: dexOf(DM_A_IDS), ownedIngredientIds: ALL_IDS, inventory });

  it("READY with the duration and S, SHORTAGE with need / have, NOT_TUNED without a duration or S", () => {
    expect(dinnerReadiness(DM_A, inputs({ egg: 2, bacon: 3, mushroom: 3 }), 60_000, 3)).toEqual({
      kind: "READY",
      durationMs: 60_000,
      minimumStars: 3,
    });
    expect(dinnerReadiness(DM_A, inputs({ egg: 1, bacon: 3, mushroom: 3 }), 60_000, 3)).toEqual({
      kind: "SHORTAGE",
      shortages: [{ ingredientId: "egg", nameJa: "たまご", need: 2, have: 1 }],
    });
    expect(dinnerReadiness(DM_A, inputs({ egg: 2, bacon: 3, mushroom: 3 }), null, 3)).toEqual({ kind: "NOT_TUNED" });
    expect(dinnerReadiness(DM_A, inputs({ egg: 2, bacon: 3, mushroom: 3 }), 60_000, null)).toEqual({ kind: "NOT_TUNED" });
  });

  it("a shortage is reported even without a duration (the player can still go refill)", () => {
    expect(dinnerReadiness(DM_A, inputs({}), null, null).kind).toBe("SHORTAGE");
  });
});

describe("resolveDinnerMinimumStars (OD-R2: S is DM-5's, injected until then)", () => {
  it("production (preview not allowed) has no S while the mission has none", () => {
    expect(resolveDinnerMinimumStars(UNTIMED, "", false)).toBeNull();
    expect(resolveDinnerMinimumStars(UNTIMED, "?dinnerMinStars=2", false)).toBeNull();
  });

  it("DEV / Preview: the explicit placeholder, or a valid ?dinnerMinStars override", () => {
    expect(resolveDinnerMinimumStars(UNTIMED, "", true)).toBe(DINNER_PREVIEW_MINIMUM_STARS_PLACEHOLDER);
    expect(resolveDinnerMinimumStars(UNTIMED, "?dinnerMinStars=5", true)).toBe(5);
    expect(resolveDinnerMinimumStars(UNTIMED, "?dinnerMinStars=1", true)).toBe(1);
    for (const bad of ["0", "6", "2.5", "abc", ""]) {
      expect(resolveDinnerMinimumStars(UNTIMED, `?dinnerMinStars=${bad}`, true), bad).toBeNull();
    }
  });

  it("a mission's own S (from DM-5 on) wins over the placeholder and any override", () => {
    const tuned = { ...DM_A, quality: { minimumStars: 4 as const } };
    expect(resolveDinnerMinimumStars(tuned, "?dinnerMinStars=1", true)).toBe(4);
    expect(resolveDinnerMinimumStars(tuned, "", false)).toBe(4);
  });
});

describe("dinnerTargetRowItems (the compact target row)", () => {
  it("lists every target in definition order with its completion", () => {
    const started = startDinnerRun(DM_A, { dex: dexOf(DM_A_IDS), ownedIngredientIds: ALL_IDS, inventory: { egg: 2, bacon: 3, mushroom: 3 } }, 0, 60_000);
    if (!started.ok) throw new Error("start");
    const run = { ...started.state, completedRecipeIds: ["funghi"] };
    expect(dinnerTargetRowItems(run).map((r) => [r.recipeId, r.completed])).toEqual([
      ["margherita", false],
      ["bismarck", false],
      ["breakfast-pizza", false],
      ["funghi", true],
    ]);
  });
});

describe("dinnerAttemptCopy (wording from the presentation-safe view only)", () => {
  const cases: [DinnerAttemptView, string, "success" | "neutral" | "fail"][] = [
    [{ category: "TARGET_PASS", recipeId: "bismarck", nameJa: "ビスマルク", stars: 4, minimumStars: 3 }, "ビスマルク完成！", "success"],
    [
      { category: "QUALITY_FAIL", recipeId: "funghi", nameJa: "フンギ", failure: { kind: "BELOW_MINIMUM_STARS", stars: 2, minimumStars: 3 } },
      "もう少し丁寧に作ろう",
      "fail",
    ],
    [{ category: "DUPLICATE_TARGET", recipeId: "funghi", nameJa: "フンギ" }, "これはもう完成済み！", "neutral"],
    [{ category: "NON_TARGET", recipeId: "marinara", nameJa: "マリナーラ" }, "マリナーラができた！", "neutral"],
    [{ category: "ORIGINAL" }, "オリジナルピザ！", "neutral"],
    [{ category: "INVALID_PIZZA", reason: "UNDERBAKED" }, "ピザとして完成しませんでした", "fail"],
  ];
  it.each(cases)("%j", (view, title, tone) => {
    expect(dinnerAttemptCopy(view)).toMatchObject({ titleJa: title, tone });
  });

  it("an ORIGINAL / INVALID copy names no recipe at all", () => {
    for (const view of [{ category: "ORIGINAL" }, { category: "INVALID_PIZZA", reason: "OVERBAKED" }] as DinnerAttemptView[]) {
      const text = JSON.stringify(dinnerAttemptCopy(view));
      for (const r of RECIPES) expect(text, r.id).not.toContain(r.nameJa);
    }
  });

  it("a quality fail on the gate names the missing ingredient of the (discovered) target", () => {
    const copy = dinnerAttemptCopy({
      category: "QUALITY_FAIL",
      recipeId: "funghi",
      nameJa: "フンギ",
      failure: { kind: "COMPLETION_GATE", reason: "INSUFFICIENT_REQUIRED_AMOUNT", ingredientId: "mushroom" },
    });
    expect(copy.lineJa).toBe("フンギ：マッシュルームの数が足りません");
  });
});

describe("Issue #1207: every Completion Gate reason is told as what actually failed", () => {
  const gate = (reason: string, ingredientId?: string) =>
    ({
      category: "QUALITY_FAIL",
      recipeId: "funghi",
      nameJa: "フンギ",
      failure: { kind: "COMPLETION_GATE", reason, ...(ingredientId ? { ingredientId } : {}) },
    }) as DinnerAttemptView;
  const cases: [string, string][] = [
    ["MISSING_REQUIRED_INGREDIENT", "フンギ：マッシュルームが入っていません"],
    ["INSUFFICIENT_REQUIRED_AMOUNT", "フンギ：マッシュルームの数が足りません"],
    ["INSUFFICIENT_SAUCE", "フンギ：マッシュルームをもう少し広くぬろう"],
    ["UNEXPECTED_INGREDIENT", "フンギ：マッシュルームはこのレシピには使いません"],
    ["UNDERSEARED", "フンギ：マッシュルームの炙りが足りません"],
    ["OVERSEARED", "フンギ：マッシュルームが焦げすぎています"],
    ["UNDERBAKED", "フンギ：生焼けでした"],
    ["OVERBAKED", "フンギ：焦げてしまいました"],
  ];
  it.each(cases)("%s", (reason, line) => {
    expect(dinnerAttemptCopy(gate(reason, "mushroom"))).toMatchObject({ tone: "fail", lineJa: line });
  });

  it("an ingredient the recipe does not use is never reported as 'missing' (the old fall-through said so)", () => {
    expect(dinnerAttemptCopy(gate("UNEXPECTED_INGREDIENT", "mushroom")).lineJa).not.toContain("入っていません");
  });

  it("an INVALID_PIZZA from searing says so instead of 'put toppings on' (and names no recipe)", () => {
    expect(dinnerAttemptCopy({ category: "INVALID_PIZZA", reason: "UNDERSEARED" }).lineJa).toBe("炙りが足りないところがありました");
    expect(dinnerAttemptCopy({ category: "INVALID_PIZZA", reason: "OVERSEARED" }).lineJa).toBe("炙りすぎて焦げたところがありました");
    expect(dinnerAttemptCopy({ category: "INVALID_PIZZA", reason: "MISSING_REQUIRED_INGREDIENT" }).lineJa).toBe("具やソースをのせて焼こう");
  });
});

describe("OD-DUI-5a: dinnerStarGap / あと★N from the injected S", () => {
  it("N = minimumStars − stars for every S = 2..5 and ★ = 1..S−1", () => {
    for (let S = 2; S <= 5; S += 1) {
      for (let stars = 1; stars < S; stars += 1) {
        const view = {
          category: "QUALITY_FAIL",
          recipeId: "margherita",
          nameJa: "マルゲリータ",
          failure: { kind: "BELOW_MINIMUM_STARS", stars, minimumStars: S },
        } as DinnerAttemptView;
        expect(dinnerStarGap(view)).toBe(S - stars);
        expect(dinnerAttemptCopy(view).gapJa).toBe(`あと★${S - stars}`);
      }
    }
  });

  it("no gap when N <= 0 (guard) or for any other result", () => {
    const zero = {
      category: "QUALITY_FAIL",
      recipeId: "margherita",
      nameJa: "マルゲリータ",
      failure: { kind: "BELOW_MINIMUM_STARS", stars: 5, minimumStars: 5 },
    } as unknown as DinnerAttemptView;
    expect(dinnerStarGap(zero)).toBeNull();
    expect(dinnerAttemptCopy(zero).gapJa).toBeUndefined();
    const others: DinnerAttemptView[] = [
      { category: "TARGET_PASS", recipeId: "bismarck", nameJa: "ビスマルク", stars: 4, minimumStars: 3 },
      { category: "QUALITY_FAIL", recipeId: "funghi", nameJa: "フンギ", failure: { kind: "COMPLETION_GATE", reason: "MISSING_REQUIRED_INGREDIENT" } },
      { category: "DUPLICATE_TARGET", recipeId: "funghi", nameJa: "フンギ" },
      { category: "NON_TARGET", recipeId: "marinara", nameJa: "マリナーラ" },
      { category: "ORIGINAL" },
      { category: "INVALID_PIZZA", reason: "OVERBAKED" },
    ];
    for (const view of others) {
      expect(dinnerStarGap(view)).toBeNull();
      expect(dinnerAttemptCopy(view).gapJa).toBeUndefined();
    }
  });
});

describe("OD-DUI-3a: dinnerLastPizzaLabel -- the pizza, never a headline", () => {
  const cases: [DinnerAttemptView, string][] = [
    [{ category: "TARGET_PASS", recipeId: "margherita", nameJa: "マルゲリータ", stars: 4, minimumStars: 3 }, "マルゲリータ ★4"],
    [
      { category: "QUALITY_FAIL", recipeId: "margherita", nameJa: "マルゲリータ", failure: { kind: "BELOW_MINIMUM_STARS", stars: 3, minimumStars: 5 } },
      "マルゲリータ ★3",
    ],
    [{ category: "QUALITY_FAIL", recipeId: "funghi", nameJa: "フンギ", failure: { kind: "COMPLETION_GATE", reason: "MISSING_REQUIRED_INGREDIENT" } }, "フンギ"],
    [{ category: "DUPLICATE_TARGET", recipeId: "bismarck", nameJa: "ビスマルク" }, "ビスマルク"],
    [{ category: "NON_TARGET", recipeId: "marinara", nameJa: "マリナーラ" }, "マリナーラ"],
    [{ category: "ORIGINAL" }, "オリジナルピザ"],
    [{ category: "INVALID_PIZZA", reason: "UNDERBAKED" }, "ピザにならなかった（生焼け）"],
    [{ category: "INVALID_PIZZA", reason: "OVERBAKED" }, "ピザにならなかった（焦げ）"],
    [{ category: "INVALID_PIZZA", reason: "MISSING_REQUIRED_INGREDIENT" }, "ピザにならなかった"],
  ];
  it.each(cases)("%j -> %s", (view, label) => {
    expect(dinnerLastPizzaLabel(view)).toBe(label);
  });

  it("never reuses a result headline", () => {
    for (const [view] of cases) {
      expect(dinnerLastPizzaLabel(view)).not.toBe(dinnerAttemptCopy(view).titleJa);
    }
  });

  it("ORIGINAL / INVALID labels name no recipe (OD-R4)", () => {
    for (const [view, label] of cases) {
      if (view.category !== "ORIGINAL" && view.category !== "INVALID_PIZZA") continue;
      for (const r of RECIPES) expect(label, r.id).not.toContain(r.nameJa);
    }
  });
});
