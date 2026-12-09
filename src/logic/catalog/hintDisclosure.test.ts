import { describe, expect, it } from "vitest";
import type { HintSheetView } from "../../state/discoveryHint";
import { disclosedHintsFromSheetView } from "./hintDisclosure";

describe("disclosedHintsFromSheetView (B-3: only what the sheet shows)", () => {
  it("the sheet carries no named ingredient after the Pitz hint bodies were removed (PR-3 K7): nothing is disclosed", () => {
    const views: (HintSheetView | null | undefined)[] = [{ kind: "TARGET" }, { kind: "REFILL" }, { kind: "CHOOSE_RESEARCH" }, null, undefined];
    for (const view of views) expect(disclosedHintsFromSheetView(view).namedIngredientIds).toEqual([]);
  });
});
