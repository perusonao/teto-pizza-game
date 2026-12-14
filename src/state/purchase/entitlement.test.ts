import { afterEach, describe, expect, it } from "vitest";
import { resetPurchasePreviewForTest } from "../../preview/purchasePreview";
import { createDefaultSave, resetSaveResult, SAVE_STORAGE_KEY } from "../persistence";
import { PURCHASE_ENABLED } from "../purchaseFlag";
import { buildSaveExport, importSave } from "../saveExport";
import { memoryStorage } from "../testSupport/memoryStorage";
import {
  clearEntitlementRecord,
  ENTITLEMENT_STORAGE_KEY,
  hasFullGameAccess,
  parseEntitlementRecord,
  readEntitlementRecord,
  resolveFullGameAccess,
  writeEntitlementRecord,
  type EntitlementRecord,
} from "./entitlement";

/**
 * 本編購入 1.0 PR-1（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §4）: 権利の控えと「本編を持っているか」の判定。
 */

const INITIAL_URL = window.location.href;
const NOW = new Date("2026-12-14T09:00:00Z");

const OWNED: EntitlementRecord = { version: 1, fullGame: true, ownership: "purchased", confirmedAt: "2026-12-14T08:00:00.000Z" };
const REVOKED: EntitlementRecord = { version: 1, fullGame: false, ownership: "unknown", confirmedAt: "2026-12-14T08:30:00.000Z" };

afterEach(() => {
  window.history.replaceState(null, "", INITIAL_URL);
  resetPurchasePreviewForTest();
});

describe("ENTITLEMENT_STORAGE_KEY", () => {
  it("is its own key, never the save key (export / import / reset do not carry or clear it)", () => {
    expect(ENTITLEMENT_STORAGE_KEY).toBe("teto-pizza-entitlement-v1");
    expect(ENTITLEMENT_STORAGE_KEY).not.toBe(SAVE_STORAGE_KEY);
  });
});

describe("parseEntitlementRecord", () => {
  it("reads a well-formed record", () => {
    expect(parseEntitlementRecord(JSON.stringify(OWNED))).toEqual(OWNED);
    const family = { ...OWNED, ownership: "family-shared" };
    expect(parseEntitlementRecord(JSON.stringify(family))).toEqual(family);
  });

  it("treats a missing, damaged, newer or misshapen record as no record", () => {
    const bad: (string | null)[] = [
      null,
      "",
      "{",
      "null",
      "[]",
      "true",
      JSON.stringify({ ...OWNED, version: 2 }),
      JSON.stringify({ ...OWNED, fullGame: "yes" }),
      JSON.stringify({ ...OWNED, ownership: "gift" }),
      JSON.stringify({ ...OWNED, confirmedAt: "not a date" }),
      JSON.stringify({ fullGame: true }),
    ];
    for (const raw of bad) expect(parseEntitlementRecord(raw), String(raw)).toBeNull();
  });

  it("drops unknown fields", () => {
    expect(parseEntitlementRecord(JSON.stringify({ ...OWNED, extra: 1 }))).toEqual(OWNED);
  });
});

describe("read / write / clear", () => {
  it("round-trips through storage and writes nothing but its own key", () => {
    const storage = memoryStorage();
    expect(readEntitlementRecord(storage)).toBeNull();
    expect(writeEntitlementRecord(OWNED, storage)).toBe(true);
    expect(storage.keys()).toEqual([ENTITLEMENT_STORAGE_KEY]);
    expect(readEntitlementRecord(storage)).toEqual(OWNED);
    expect(writeEntitlementRecord(REVOKED, storage)).toBe(true);
    expect(readEntitlementRecord(storage)).toEqual(REVOKED);
    clearEntitlementRecord(storage);
    expect(readEntitlementRecord(storage)).toBeNull();
  });

  it("reports failure when the storage throws or is missing", () => {
    const throwing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(writeEntitlementRecord(OWNED, throwing)).toBe(false);
    expect(readEntitlementRecord(throwing)).toBeNull();
    expect(() => clearEntitlementRecord(throwing)).not.toThrow();
    expect(writeEntitlementRecord(OWNED, null)).toBe(false);
    expect(readEntitlementRecord(null)).toBeNull();
  });
});

describe("resolveFullGameAccess (pure)", () => {
  it("is always true while the purchase feature is off (today's behaviour: all 60 recipes)", () => {
    for (const record of [null, OWNED, REVOKED]) {
      for (const override of [null, "owned", "none"] as const) {
        expect(resolveFullGameAccess({ purchaseEnabled: false, override, record })).toBe(true);
      }
    }
  });

  it("with the feature on: the Preview / DEV override wins, then the record", () => {
    expect(resolveFullGameAccess({ purchaseEnabled: true, override: "owned", record: null })).toBe(true);
    expect(resolveFullGameAccess({ purchaseEnabled: true, override: "none", record: OWNED })).toBe(false);
    expect(resolveFullGameAccess({ purchaseEnabled: true, override: null, record: OWNED })).toBe(true);
    expect(resolveFullGameAccess({ purchaseEnabled: true, override: null, record: REVOKED })).toBe(false);
    expect(resolveFullGameAccess({ purchaseEnabled: true, override: null, record: null })).toBe(false);
  });
});

describe("hasFullGameAccess (DEV build)", () => {
  it("the production flag is OFF, so every player has the full game whatever the record says", () => {
    expect(PURCHASE_ENABLED).toBe(false);
    expect(hasFullGameAccess(memoryStorage())).toBe(true);
    expect(hasFullGameAccess(memoryStorage({ [ENTITLEMENT_STORAGE_KEY]: JSON.stringify(REVOKED) }))).toBe(true);
  });

  it("?purchasePreview=on reads the record; no record means not owned", () => {
    window.history.replaceState(null, "", "/?purchasePreview=on");
    expect(hasFullGameAccess(memoryStorage())).toBe(false);
    expect(hasFullGameAccess(memoryStorage({ [ENTITLEMENT_STORAGE_KEY]: JSON.stringify(OWNED) }))).toBe(true);
    expect(hasFullGameAccess(memoryStorage({ [ENTITLEMENT_STORAGE_KEY]: JSON.stringify(REVOKED) }))).toBe(false);
  });

  it("?purchaseEntitlement=owned|none overrides the record only while the feature is on", () => {
    window.history.replaceState(null, "", "/?purchasePreview=on&purchaseEntitlement=owned");
    expect(hasFullGameAccess(memoryStorage())).toBe(true);
    resetPurchasePreviewForTest();
    window.history.replaceState(null, "", "/?purchasePreview=on&purchaseEntitlement=none");
    expect(hasFullGameAccess(memoryStorage({ [ENTITLEMENT_STORAGE_KEY]: JSON.stringify(OWNED) }))).toBe(false);
    resetPurchasePreviewForTest();
    window.history.replaceState(null, "", "/?purchaseEntitlement=none");
    expect(hasFullGameAccess(memoryStorage())).toBe(true);
  });
});

describe("the record stays out of the save's own paths", () => {
  const saveText = JSON.stringify(createDefaultSave());

  it("a save export does not carry the record", () => {
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: saveText, [ENTITLEMENT_STORAGE_KEY]: JSON.stringify(OWNED) });
    const result = buildSaveExport(storage, NOW, "test-build");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.text).not.toContain(ENTITLEMENT_STORAGE_KEY);
    expect(result.text).not.toContain("fullGame");
  });

  it("an import replaces the save and leaves the record as it was", () => {
    const record = JSON.stringify(REVOKED);
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: saveText, [ENTITLEMENT_STORAGE_KEY]: record });
    const imported = JSON.stringify({ ...createDefaultSave(), pitzBalance: 999 });
    expect(importSave(storage, imported, NOW)).toEqual({ ok: true });
    expect(storage.getItem(ENTITLEMENT_STORAGE_KEY)).toBe(record);
  });

  it("a full game reset removes the save and keeps the record (a bought full game survives a reset)", () => {
    const record = JSON.stringify(OWNED);
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: saveText, [ENTITLEMENT_STORAGE_KEY]: record });
    expect(resetSaveResult(storage)).toEqual({ ok: true });
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(ENTITLEMENT_STORAGE_KEY)).toBe(record);
  });
});
