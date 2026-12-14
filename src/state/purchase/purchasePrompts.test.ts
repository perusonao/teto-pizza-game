import { describe, expect, it } from "vitest";
import { markPurchasePromptsShown, parseShownPurchasePrompts, PURCHASE_PROMPTS_STORAGE_KEY, readShownPurchasePrompts } from "./purchasePrompts";
import type { StorageLike } from "../persistence";

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe("purchase auto-prompt record (D-8)", () => {
  it("reads nothing as nothing shown, and ignores broken or unknown records", () => {
    expect(parseShownPurchasePrompts(null)).toEqual([]);
    expect(parseShownPurchasePrompts("{")).toEqual([]);
    expect(parseShownPurchasePrompts(JSON.stringify({ version: 2, shown: ["reputation"] }))).toEqual([]);
    expect(parseShownPurchasePrompts(JSON.stringify({ version: 1, shown: ["reputation", "other"] }))).toEqual(["reputation"]);
  });

  it("adds to what was shown and keeps it in its own key (not the save)", () => {
    const storage = memoryStorage();
    expect(readShownPurchasePrompts(storage)).toEqual([]);
    expect(markPurchasePromptsShown(["reputation"], storage)).toEqual(["reputation"]);
    expect(markPurchasePromptsShown(["conditions"], storage)).toEqual(["reputation", "conditions"]);
    expect(readShownPurchasePrompts(storage)).toEqual(["reputation", "conditions"]);
    expect([...storage.data.keys()]).toEqual([PURCHASE_PROMPTS_STORAGE_KEY]);
    expect(PURCHASE_PROMPTS_STORAGE_KEY).toBe("teto-pizza-purchase-prompts-v1");
  });

  it("survives storage that throws", () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error("x");
      },
      setItem: () => {
        throw new Error("x");
      },
      removeItem: () => {},
    };
    expect(readShownPurchasePrompts(broken)).toEqual([]);
    expect(markPurchasePromptsShown(["reputation"], broken)).toEqual(["reputation"]);
  });
});
