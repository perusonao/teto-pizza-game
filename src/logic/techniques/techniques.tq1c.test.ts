import { describe, expect, it } from "vitest";
import { NEAR_MISS_COPY } from "../../state/resultNearMiss";

/**
 * Cooking Techniques 1.0 TQ-1C (Issue #287): gate §8 T15 / T15a / T20.
 *
 * OD-TQ1C-2: the near-miss k-rule applies to SAUCE_ONLY uniformly, but only from TQ-1D (with Human
 * Verification) -- TQ-1C must not change a single production near-miss line. The audit number the
 * Owner decided on (SSOT §1.1: 12 of 47 SAUCE_ONLY cases would fall back) is pinned here with the
 * pure functions only, so TQ-1D starts from a checked baseline.
 */

describe("T15: TQ-1C does not change the production near-miss copy", () => {
  it("the SAUCE_ONLY line and the rest of NEAR_MISS_COPY are unchanged", () => {
    expect(NEAR_MISS_COPY).toEqual({
      ADD_ONE: "\u{1F90F} おしい！ 材料をあと1つ足すと、何か見つかりそう！",
      REMOVE_ONE: "\u{1F90F} おしい！ 材料を1つ減らすと、何か見つかりそう！",
      SAUCE_ONLY: "\u{1F90F} おしい！ ソースを変えると、何か見つかりそう！",
      CLOSE: "\u{1F440} かなり近づいてるよ。少しだけ変えてみよう！",
      FAR_KEY_UNUSED: "\u{1F6D2} 新しく入荷した材料は使ってみた？",
    });
  });

  it("resultNearMiss does not apply the k-rule yet (it does not read the technique modules)", () => {
    const source = Object.values(
      import.meta.glob<string>("../../state/resultNearMiss.ts", { query: "?raw", import: "default", eager: true }),
    )[0];
    expect(source).not.toMatch(/techniques|nearMissPrivacy|axisGuidanceAllowed|sauceAxisAnswerCount/);
  });
});

describe("T20: architecture -- which screens may read technique state (TQ-1D)", () => {
  const ui = import.meta.glob<string>(["../../components/**/*.tsx", "../../screens/**/*.tsx", "!../../**/*.test.tsx"], {
    query: "?raw",
    import: "default",
    eager: true,
  });

  // TQ-1D: exactly these four files render a technique: the Dex section (pre-computed views), the RESULT's
  // technique stage (the component + its host), and the screen that hands `lastTechniqueDiscovery` over.
  const TECHNIQUE_UI = [
    "components/DexOverlay.tsx",
    "components/ResultPanel.tsx",
    "components/TechniqueReveal.tsx",
    "screens/GameScreen.tsx",
  ];

  it("only the Dex section, the RESULT technique stage and its host mention a technique module", () => {
    expect(Object.keys(ui).length).toBeGreaterThan(10);
    const mentioning = Object.entries(ui)
      .filter(([, source]) => /discoveredTechniqueIds|lastTechniqueDiscovery|discoveryReveal|techniques/.test(source))
      .map(([path]) => path.replace(/^(\.\.\/)+/, ""))
      .sort();
    expect(mentioning).toEqual(TECHNIQUE_UI);
  });

  it("no screen reads the raw ledger: it reaches the UI only as the just-discovered list or pre-computed Dex views", () => {
    for (const [path, source] of Object.entries(ui)) expect(/discoveredTechniqueIds/.test(source), path).toBe(false);
  });

  it("the runtime reads technique state only in the reducer, App (hydrate + persist), the reveal selector and persistence", () => {
    const runtime = import.meta.glob<string>(["../../**/*.ts", "../../**/*.tsx", "!../../**/*.test.ts", "!../../**/*.test.tsx", "!../../**/testSupport/**"], {
      query: "?raw",
      import: "default",
      eager: true,
    });
    const readers = Object.entries(runtime)
      // Same-directory paths ("./…") are the technique modules themselves.
      .filter(([path]) => !path.startsWith("./") && !path.endsWith("/data/techniques.ts"))
      .filter(([, source]) => /discoveredTechniqueIds|lastTechniqueDiscovery/.test(source))
      .map(([path]) => path.replace(/^(\.\.\/)+/, ""))
      .sort();
    // DEV State Editor (Issue #403): the DEV / Preview-only editor edits the technique ledger as one of the save's
    // progression fields (devtools/stateModel.ts the field, presets.ts the presets, saveMerge.ts the unknown-id
    // preservation). It is not part of the runtime: ../main.tsx reaches it only behind the DEV / Preview env check
    // (dynamic import) and ../preview/previewIsolation.gate.test.ts proves a production bundle has none of it.
    expect(readers).toEqual([
      "App.tsx",
      "devtools/presets.ts",
      "devtools/saveMerge.ts",
      "devtools/stateModel.ts",
      "screens/GameScreen.tsx",
      "state/discoveryReveal.ts",
      "state/gameReducer.ts",
      // R8 (#617): the save snapshot a round commit writes (roundCommit), the startup hydrate (startup) and the completion summary (pendingRoundSettle).
      "state/pendingRoundSettle.ts",
      "state/persistence.ts",
      "state/roundCommit.ts",
      "state/startup.ts",
    ]);
  });
});
