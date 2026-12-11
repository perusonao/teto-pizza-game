import { describe, expect, it } from "vitest";
import {
  advancedOrdersForWrite,
  EMPTY_ADVANCED_ORDERS_SAVE,
  isDefaultAdvancedOrdersSave,
  MAX_STORED_ADVANCED_MARKS,
  mergeAdvancedOrdersSave,
  normalizeAdvancedOrdersSave,
  readAdvancedOrdersSave,
  sameAdvancedOrdersSave,
  serializeAdvancedOrdersSave,
  type AdvancedOrdersSaveState,
} from "./advancedOrdersSave";

/** 上級注文 1.0 §10.2: the `advancedOrders` save item -- fail-soft read, merge, write. */

const zero = { offered: 0, taken: 0, downgraded: 0, served: 0, met: 0, failed: 0 };
const state = (over: Partial<AdvancedOrdersSaveState> = {}): AdvancedOrdersSaveState => ({ ...EMPTY_ADVANCED_ORDERS_SAVE, ...over });

describe("read (fail-soft)", () => {
  it("absent -> absent; newer v -> newer-version; other shapes -> unreadable. Never throws", () => {
    expect(readAdvancedOrdersSave(undefined)).toEqual({ state: undefined, report: { status: "absent", droppedEntries: 0 } });
    expect(readAdvancedOrdersSave({ v: 2, onBoard: [] }).report.status).toBe("newer-version");
    for (const raw of [null, 3, "x", [], { v: 0 }, { v: "1" }, { onBoard: [] }]) {
      expect(readAdvancedOrdersSave(raw)).toEqual({ state: undefined, report: { status: "unreadable", droppedEntries: 0 } });
    }
  });

  it("reads the design's example (§10.2)", () => {
    const raw = {
      v: 1,
      onBoard: [{ orderId: "board-12", kind: "MEMORY" }],
      stats: {
        MEMORY: { offered: 9, taken: 6, downgraded: 2, served: 5, met: 4, failed: 1 },
        BAKE: { offered: 8, taken: 5, downgraded: 3, served: 4, met: 3, failed: 1 },
      },
    };
    const read = readAdvancedOrdersSave(raw);
    expect(read.report).toEqual({ status: "read", droppedEntries: 0 });
    expect(read.state).toEqual({ onBoard: [{ kind: "MEMORY", orderId: "board-12" }], stats: raw.stats });
    expect(serializeAdvancedOrdersSave(read.state!)).toEqual(raw);
  });

  it("drops broken mark rows on their own, and a second row for the same order", () => {
    const read = readAdvancedOrdersSave({
      v: 1,
      onBoard: [
        { orderId: "board-1", kind: "BAKE" },
        { orderId: "nope", kind: "MEMORY" },
        { orderId: "board-2", kind: "lower" },
        { orderId: "board-3" },
        "x",
        { orderId: "board-1", kind: "MEMORY" },
        { orderId: "board-4", kind: "FOREIGN" },
      ],
    });
    expect(read.state!.onBoard).toEqual([{ kind: "BAKE", orderId: "board-1" }]);
    expect(read.report.droppedEntries).toBe(6);
  });

  it("keeps a mark of an unknown kind verbatim (ignored by the game, written back)", () => {
    const steam = { orderId: "board-5", kind: "STEAM", extra: { level: 2 } };
    const read = readAdvancedOrdersSave({ v: 1, onBoard: [steam] });
    expect(read.state!.onBoard).toEqual([{ kind: "FOREIGN", orderId: "board-5", raw: steam }]);
    expect(read.report.droppedEntries).toBe(0);
    expect(serializeAdvancedOrdersSave(read.state!).onBoard).toEqual([steam]);
  });

  it("bounds the stored mark list", () => {
    const onBoard = Array.from({ length: MAX_STORED_ADVANCED_MARKS + 5 }, (_, i) => ({ orderId: `board-${i + 1}`, kind: "MEMORY" }));
    const read = readAdvancedOrdersSave({ v: 1, onBoard });
    expect(read.state!.onBoard).toHaveLength(MAX_STORED_ADVANCED_MARKS);
    expect(read.report.droppedEntries).toBe(5);
  });

  it("a count that is not a non-negative integer reads 0 (and is counted as dropped); missing counts read 0", () => {
    const read = readAdvancedOrdersSave({ v: 1, stats: { MEMORY: { offered: -1, taken: 1.5, served: "3", met: 2 }, BAKE: "x" } });
    expect(read.state!.stats.MEMORY).toEqual({ ...zero, met: 2 });
    expect(read.state!.stats.BAKE).toEqual(zero);
    expect(read.report.droppedEntries).toBe(4);
  });
});

describe("merge / default / compare", () => {
  const a = state({
    onBoard: [{ kind: "MEMORY", orderId: "board-1" }],
    stats: { MEMORY: { ...zero, offered: 3, served: 2 }, BAKE: { ...zero, failed: 4 } },
  });
  const b = state({
    onBoard: [{ kind: "BAKE", orderId: "board-7" }],
    stats: { MEMORY: { ...zero, offered: 2, served: 5 }, BAKE: { ...zero, failed: 1, met: 1 } },
  });

  it("onBoard: the snapshot (`more`) wins; every count is the maximum", () => {
    const merged = mergeAdvancedOrdersSave(a, b);
    expect(merged.onBoard).toEqual(b.onBoard);
    expect(merged.stats.MEMORY).toEqual({ ...zero, offered: 3, served: 5 });
    expect(merged.stats.BAKE).toEqual({ ...zero, failed: 4, met: 1 });
    expect(mergeAdvancedOrdersSave(merged, b)).toEqual(merged); // idempotent
  });

  it("default = no marks and every count 0", () => {
    expect(isDefaultAdvancedOrdersSave(EMPTY_ADVANCED_ORDERS_SAVE)).toBe(true);
    expect(isDefaultAdvancedOrdersSave(a)).toBe(false);
    expect(isDefaultAdvancedOrdersSave(state({ onBoard: [{ kind: "BAKE", orderId: "board-1" }] }))).toBe(false);
  });

  it("same / normalize", () => {
    expect(sameAdvancedOrdersSave(a, normalizeAdvancedOrdersSave(a))).toBe(true);
    expect(sameAdvancedOrdersSave(a, b)).toBe(false);
    expect(sameAdvancedOrdersSave(undefined, undefined)).toBe(true);
    expect(sameAdvancedOrdersSave(a, undefined)).toBe(false);
  });
});

describe("write", () => {
  const ours = state({ onBoard: [{ kind: "BAKE", orderId: "board-3" }], stats: { MEMORY: zero, BAKE: { ...zero, offered: 1 } } });

  it("absent or default state: storage keeps what it holds (no key is created)", () => {
    expect(advancedOrdersForWrite(undefined, undefined)).toBeUndefined();
    expect(advancedOrdersForWrite(EMPTY_ADVANCED_ORDERS_SAVE, undefined)).toBeUndefined();
    const stored = { v: 1, onBoard: [{ orderId: "board-1", kind: "MEMORY" }] };
    expect(advancedOrdersForWrite(EMPTY_ADVANCED_ORDERS_SAVE, stored)).toBe(stored);
  });

  it("a newer build's version is never overwritten", () => {
    const newer = { v: 2, whatever: true };
    expect(advancedOrdersForWrite(ours, newer)).toBe(newer);
  });

  it("nothing / unreadable stored: our state is written", () => {
    expect(advancedOrdersForWrite(ours, undefined)).toEqual(serializeAdvancedOrdersSave(ours));
    expect(advancedOrdersForWrite(ours, "garbage")).toEqual(serializeAdvancedOrdersSave(ours));
  });

  it("merges into a stored object, keeping unknown root keys, unknown stats kinds and unknown count sub-keys", () => {
    const stored = {
      v: 1,
      futureRoot: { a: 1 },
      onBoard: [{ orderId: "board-1", kind: "MEMORY" }],
      stats: {
        MEMORY: { offered: 5, served: 2, met: 1, streak: 3 },
        BAKE: { offered: 0 },
        STEAM: { offered: 9 },
      },
    };
    const out = advancedOrdersForWrite(ours, stored) as Record<string, unknown>;
    expect(out.futureRoot).toEqual({ a: 1 });
    expect(out.onBoard).toEqual([{ orderId: "board-3", kind: "BAKE" }]);
    expect(out.stats).toEqual({
      STEAM: { offered: 9 },
      MEMORY: { streak: 3, ...zero, offered: 5, served: 2, met: 1 },
      BAKE: { ...zero, offered: 1 },
    });
  });
});
