import { describe, expect, it } from "vitest";
import {
  EMPTY_REGULARS_SAVE,
  isDefaultRegularsSave,
  mergeRegularRecord,
  mergeRegularsSave,
  readRegularsSave,
  REGULAR_SATISFACTION_MAX,
  regularsForWrite,
  sameRegularsSave,
  serializeRegularsSave,
  type RegularRecord,
  type RegularsSaveState,
} from "./regularsSave";

/** M2 §4.1 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md): the `regulars` item's read / merge / write rules. */

const rec = (over: Partial<RegularRecord> = {}): RegularRecord => ({ sat: 10, served: 3, ms: [], req: 0, reqAt: 0, ...over });
const state = (over: Partial<RegularsSaveState> = {}): RegularsSaveState => ({ ...EMPTY_REGULARS_SAVE, ...over });
const SAMPLE: RegularsSaveState = state({
  byCustomer: { fumi: rec({ sat: 47, served: 14, ms: [1, 2], req: 1, reqAt: 19 }), yui: rec({ sat: 12, served: 4 }) },
  boardServed: 18,
  declineAt: 18,
  reqGapAt: 16,
  requests: [{ kind: "KODAWARI", id: "rq-3", customer: "yui", orderId: "board-12", line: 1 }],
  nextRequestSeq: 4,
});

describe("regulars: read (fail-soft)", () => {
  it("absent -> absent report, no state", () => {
    expect(readRegularsSave(undefined)).toEqual({ state: undefined, report: { status: "absent", droppedEntries: 0 } });
  });

  it("round-trips its own stored form exactly", () => {
    const read = readRegularsSave(JSON.parse(JSON.stringify(serializeRegularsSave(SAMPLE))));
    expect(read.report).toEqual({ status: "read", droppedEntries: 0 });
    expect(sameRegularsSave(read.state, SAMPLE)).toBe(true);
  });

  it("a non-object or an unknown v reads as unreadable (absent); a newer v as newer-version", () => {
    for (const raw of [null, 3, "x", [], { v: 0 }, { v: "1" }, {}]) {
      expect(readRegularsSave(raw)).toEqual({ state: undefined, report: { status: "unreadable", droppedEntries: 0 } });
    }
    expect(readRegularsSave({ v: 2, byCustomer: {} }).report.status).toBe("newer-version");
  });

  it("drops a broken or unknown customer on its own, clamps sat into 0..130, cleans the milestone ledger", () => {
    const read = readRegularsSave({
      v: 1,
      byCustomer: {
        fumi: { sat: 999, served: 2, ms: [3, 1, 3, 9, "2", 0] },
        sota: { sat: -5, served: 1 },
        kenji: { sat: 1.5, served: 1 },
        takuya: { sat: 3, served: -1 },
        yui: { sat: 3, served: 1, ms: "broken" },
        newcomer: { sat: 3, served: 1 },
      },
    });
    expect(read.state?.byCustomer).toEqual({
      fumi: { sat: REGULAR_SATISFACTION_MAX, served: 2, ms: [1, 3], req: 0, reqAt: 0 },
      sota: { sat: 0, served: 1, ms: [], req: 0, reqAt: 0 },
    });
    expect(read.report).toEqual({ status: "read", droppedEntries: 4 });
  });

  it("keeps a request of an unknown kind verbatim, drops broken / duplicate requests", () => {
    const foreign = { id: "rq-5", kind: "NEW_RECIPE", customer: "mika", recipeId: "pesto-pollo", stage: "ASKED" };
    const read = readRegularsSave({
      v: 1,
      requests: [
        { id: "rq-1", kind: "KODAWARI", customer: "yui", orderId: "board-3", line: 0 },
        { id: "rq-2", kind: "KODAWARI", customer: "yui", orderId: "board-3", line: 1 }, // same order
        { id: "rq-1", kind: "KODAWARI", customer: "fumi", orderId: "board-4", line: 1 }, // same id
        { id: "rq-3", kind: "KODAWARI", customer: "nobody", orderId: "board-5", line: 1 },
        { id: "bad", kind: "KODAWARI", customer: "yui", orderId: "board-6", line: 1 },
        foreign,
      ],
    });
    expect(read.state?.requests).toEqual([
      { kind: "KODAWARI", id: "rq-1", customer: "yui", orderId: "board-3", line: 0 },
      { kind: "FOREIGN", id: "rq-5", raw: foreign },
    ]);
    expect(read.state?.nextRequestSeq).toBe(6);
    expect(read.report.droppedEntries).toBe(4);
  });

  it("repairs the clocks: boardServed never below the customers' served total, a broken clock reads as 0", () => {
    const read = readRegularsSave({ v: 1, byCustomer: { fumi: { sat: 1, served: 7 } }, boardServed: 2, declineAt: -1, reqGapAt: "x" });
    expect(read.state).toMatchObject({ boardServed: 7, declineAt: 0, reqGapAt: 0, nextRequestSeq: 1 });
    expect(read.report.droppedEntries).toBe(2);
  });
});

describe("regulars: merge (§3.1 案 C)", () => {
  it("per customer the larger served wins whole; milestones are a union; req / reqAt are maxima", () => {
    const stale = rec({ sat: 60, served: 10, ms: [1, 2, 3], req: 2, reqAt: 30 });
    const fresh = rec({ sat: 40, served: 11, ms: [1, 2], req: 1, reqAt: 20 });
    expect(mergeRegularRecord(stale, fresh)).toEqual({ sat: 40, served: 11, ms: [1, 2, 3], req: 2, reqAt: 30 });
    expect(mergeRegularRecord(fresh, stale)).toEqual({ sat: 40, served: 11, ms: [1, 2, 3], req: 2, reqAt: 30 });
  });

  it("a satisfaction that went down is kept when its serve count is newer (not a max merge)", () => {
    const merged = mergeRegularRecord(rec({ sat: 50, served: 5 }), rec({ sat: 48, served: 6 }));
    expect(merged.sat).toBe(48);
  });

  it("ties on served go to the larger sat", () => {
    expect(mergeRegularRecord(rec({ sat: 5, served: 3 }), rec({ sat: 9, served: 3 })).sat).toBe(9);
  });

  it("is idempotent, and commutative except for the snapshot's request list", () => {
    const other = state({
      byCustomer: { fumi: rec({ sat: 30, served: 15, ms: [1] }), sota: rec({ sat: 4, served: 2 }) },
      boardServed: 20,
      declineAt: 10,
      reqGapAt: 21,
      requests: [],
      nextRequestSeq: 2,
    });
    expect(sameRegularsSave(mergeRegularsSave(SAMPLE, SAMPLE), SAMPLE)).toBe(true);
    const ab = mergeRegularsSave(SAMPLE, other);
    const ba = mergeRegularsSave(other, SAMPLE);
    expect({ ...ab, requests: [] }).toEqual({ ...ba, requests: [] });
    expect(ab.requests).toEqual(other.requests);
    expect(ab).toMatchObject({ boardServed: 20, declineAt: 18, reqGapAt: 21, nextRequestSeq: 4 });
    expect(ab.byCustomer.fumi).toEqual({ sat: 30, served: 15, ms: [1, 2], req: 1, reqAt: 19 });
  });

  it("never loses a paid milestone, whatever the merge order", () => {
    const paid = state({ byCustomer: { gen: rec({ sat: 0, served: 40, ms: [1, 2, 3, 4] }) } });
    const newer = state({ byCustomer: { gen: rec({ sat: 2, served: 41, ms: [] }) } });
    expect(mergeRegularsSave(paid, newer).byCustomer.gen?.ms).toEqual([1, 2, 3, 4]);
    expect(mergeRegularsSave(newer, paid).byCustomer.gen?.ms).toEqual([1, 2, 3, 4]);
  });
});

describe("regulars: write", () => {
  it("a default or absent state puts back whatever is stored (nothing creates the key)", () => {
    expect(isDefaultRegularsSave(EMPTY_REGULARS_SAVE)).toBe(true);
    expect(regularsForWrite(undefined, undefined)).toBeUndefined();
    expect(regularsForWrite(EMPTY_REGULARS_SAVE, undefined)).toBeUndefined();
    const opaque = { v: 1, junk: true, byCustomer: "broken" };
    expect(regularsForWrite(EMPTY_REGULARS_SAVE, opaque)).toBe(opaque);
  });

  it("never overwrites a newer build's version", () => {
    const newer = { v: 2, whatever: [1] };
    expect(regularsForWrite(SAMPLE, newer)).toBe(newer);
  });

  it("writes its own state over nothing or an unreadable value", () => {
    expect(regularsForWrite(SAMPLE, undefined)).toEqual(serializeRegularsSave(SAMPLE));
    expect(regularsForWrite(SAMPLE, "garbage")).toEqual(serializeRegularsSave(SAMPLE));
  });

  it("merges into a stored object, keeping unknown sub-keys and a well-formed unknown customer", () => {
    const stored = {
      v: 1,
      extra: "kept",
      byCustomer: { fumi: { sat: 60, served: 20, ms: [1, 2, 3], note: "kept" }, "future-cast": { sat: 1, served: 1 } },
      boardServed: 25,
    };
    const out = regularsForWrite(SAMPLE, stored) as Record<string, unknown>;
    expect(out.extra).toBe("kept");
    expect(out.boardServed).toBe(25);
    const customers = out.byCustomer as Record<string, Record<string, unknown>>;
    expect(customers["future-cast"]).toEqual({ sat: 1, served: 1 });
    expect(customers.fumi).toEqual({ note: "kept", sat: 60, served: 20, ms: [1, 2, 3], req: 1, reqAt: 19 });
    expect(customers.yui).toMatchObject({ sat: 12, served: 4 });
  });
});
