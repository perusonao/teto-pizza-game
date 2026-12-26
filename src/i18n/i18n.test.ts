import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allMessages, t } from ".";

describe("i18n dictionary (#1176)", () => {
  const all = allMessages();

  it("has no empty text", () => {
    expect(all.length).toBeGreaterThan(0);
    for (const [key, text] of all) expect(text.trim(), key).not.toBe("");
  });

  it("t() returns the dictionary text unchanged when there are no params", () => {
    expect(t("save.diag.step.bake")).toBe("焼成");
  });

  it("t() replaces {name} placeholders and keeps unknown ones visible", () => {
    expect(t("save.diag.attempt.length", { n: 12 })).toBe("12文字");
    expect(t("save.diag.attempt.length", {})).toBe("{n}文字");
  });

  it("t() ignores inherited prototype properties and undefined param values", () => {
    const inherited = Object.create({ n: 99 }) as Record<string, string | number>;
    expect(t("save.diag.attempt.length", inherited)).toBe("{n}文字");
    expect(t("save.diag.attempt.length", { n: undefined as unknown as number })).toBe("{n}文字");
  });

  it("every placeholder in the dictionary is a plain {word}", () => {
    for (const [key, text] of all) {
      const braces = text.match(/[{}]/g) ?? [];
      const wellFormed = text.match(/\{\w+\}/g) ?? [];
      expect(braces.length, key).toBe(wellFormed.length * 2);
    }
  });

  // Ratchet: files whose text has moved to the dictionary must not grow Japanese literals again. Add a file here when its stage lands.
  it.each([
    "src/state/saveNoticeCopy.ts",
    "src/state/saveDiagnosticsCopy.ts",
    "src/screens/HomeScreen.tsx",
    "src/screens/HomeTabBar.tsx",
    "src/screens/OrderBoardScreen.tsx",
    "src/screens/DeclineConfirmDialog.tsx",
    "src/screens/PizzaSelectScreen.tsx",
    "src/screens/LunchRushScreen.tsx",
    "src/screens/RegularsBookScreen.tsx",
    "src/components/ResultPanel.tsx",
    "src/state/roundNoticeCopy.ts",
    "src/logic/resultBreakdownSections.ts",
    "src/components/SettingsOverlay.tsx",
    "src/components/SaveTransferSection.tsx",
    "src/components/DinnerGameUi.tsx",
    "src/state/dinnerView.ts",
    "src/components/MissionResultOverlay.tsx",
    "src/components/ShopHintBoard.tsx",
    "src/components/DexOverlay.tsx",
    "src/state/advancedOrdersView.ts",
    "src/logic/dough2/dough2Readout.ts",
    "src/components/MenuDevTargetCard.tsx",
    "src/components/ShopOverlay.tsx",
    "src/components/PantryPane.tsx",
    "src/components/SauceMetricsPanel.tsx",
    "src/components/SearLayer.tsx",
    "src/state/rankUpView.ts",
    "src/components/MarketPane.tsx",
    "src/components/ShopPromotionDialogs.tsx",
    "src/components/PurchaseSheet.tsx",
    "src/components/ShopScaleBody.tsx",
    "src/components/ShopSlotScreens.tsx",
    "src/components/HintSheet.tsx",
    "src/components/trialNotebookCopy.ts",
    "src/components/WeeklyRankingBody.tsx",
    "src/components/CookingPrepLayer.tsx",
    "src/logic/bake.ts",
    "src/components/researchUxCopy.ts",
    "src/components/researchBoardCopy.ts",
    "src/logic/discovery/hint5Ladder.ts",
    "src/components/LeaveHomeConfirmDialog.tsx",
    "src/components/MissionServePanel.tsx",
    "src/components/PlayerReferencePreview.tsx",
    "src/components/ResultSummaryParts.tsx",
    "src/logic/sear/searWindow.ts",
    "src/logic/sear/searHold.ts",
    "src/screens/DinnerMissionScreen.tsx",
    "src/logic/discovery/deductionHint.ts",
    "src/logic/discovery/hintSteps.ts",
    "src/logic/scoringV2/index.ts",
    "src/state/resultNearMiss.ts",
    "src/components/InventoryOverlay.tsx",
    "src/components/MissionShortagePanel.tsx",
    "src/components/RoundSaveNotices.tsx",
    "src/components/ShopSlotPicker.tsx",
    "src/components/WeeklyRewardDialog.tsx",
    "src/components/weeklyRewardLine.ts",
    "src/components/ChangelogOverlay.tsx",
    "src/components/ScoreBreakdownPanel.tsx",
    "src/components/ScoreBreakdownModal.tsx",
    "src/components/openPoolCopy.ts",
    "src/components/BakeOverlay.tsx",
    "src/components/DoughKindSwitch.tsx",
    "src/components/PanSwitch.tsx",
    "src/components/MakingStepTabs.tsx",
    "src/components/ResearchPointsNote.tsx",
    "src/components/SauceRemainingGauge.tsx",
    "src/components/SaveNoticeBanner.tsx",
    "src/components/ShelfTabs.tsx",
    "src/components/ShopLockedSection.tsx",
    "src/components/TrialNotebookSheet.tsx",
    "src/components/WeeklyRankingOverlay.tsx",
    "src/components/weeklyRanking.ts",
    "src/components/DialogueBox.tsx",
    "src/components/ModalSheet.tsx",
    "src/components/TechniqueReveal.tsx",
    "src/components/PizzaVisualPieces.tsx",
    "src/components/ReferencePreview.tsx",
    "src/components/dough2/Dough2Gauge.tsx",
    "src/logic/bakeAssist.ts",
    "src/logic/discovery/deductionRequest.ts",
    "src/logic/discovery/postDiscoveryPrimary.ts",
    "src/logic/discovery/researchEntry.ts",
    "src/logic/discovery/researchResultFeedback.ts",
    "src/logic/efficiency.ts",
    "src/logic/pantry.ts",
    "src/logic/prep/panDoneness.ts",
    "src/logic/progression/shopStageView.ts",
    "src/logic/sauceEvaluation.ts",
    "src/logic/scoringV2/bakeComponent.ts",
    "src/logic/scoringV2/boundary.ts",
    "src/logic/scoringV3/bakeAxis.ts",
    "src/logic/scoringV3/doughAxis.ts",
    "src/logic/scoringV3/index.ts",
    "src/logic/starterWaitPresentation.ts",
    "src/logic/techniques/nearMissPrivacy.ts",
    "src/state/appNavigation.ts",
    "src/state/executionAdvice.ts",
    "src/state/howLayerMethods.ts",
    "src/state/materialEntitlement.ts",
    "src/state/menuDevTargetView.ts",
    "src/state/orderBoard.ts",
    "src/state/originalResultCopy.ts",
    "src/state/panShapeNotice.ts",
    "src/state/recipeChapters.ts",
    "src/state/regularsBook.ts",
    "src/state/regularsView.ts",
    "src/state/saveExport.ts",
    "src/state/searNotice.ts",
    "src/state/starterPantry.ts",
  ])("%s holds no Japanese string literal", (file) => {
    // Comments are not screen text: drop `//`, `/* */` (also JSX `{/* */}`, including multi-line ones) before looking for Japanese.
    const code = readFileSync(file, "utf-8")
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .filter((line) => !/^\s*\/\//.test(line));
    const offenders = code.filter((line) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(line));
    expect(offenders).toEqual([]);
  });
});
