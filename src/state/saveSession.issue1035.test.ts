import { beforeEach, describe, expect, it } from "vitest";
import { SAVE_STORAGE_KEY } from "./persistence";
import { resetSaveSessionsForTests } from "./saveSession";
import { memoryStorage } from "./testSupport/memoryStorage";
import { SEED_SAVE, Tab, fugazzaAtBake } from "./testSupport/r8Harness";

/**
 * Issue #1035 investigation -- CHARACTERIZATION of current behavior (no production change). Records only step / outcome /
 * reason, never save text. Case B pins a known gap: when flipping it with a fix, change the final expectation.
 */
const onion = (t: Tab) => (t.stored().inventory as Record<string, number>).onion;
const reasonOf = (step: { status: string }) => (step as { commit?: { block?: string; failure?: string } }).commit;

beforeEach(() => resetSaveSessionsForTests());

describe("#1035 save-guard refusals (one tab)", () => {
  it("A: a foreign text that later goes away is a transient refusal; the same bake then commits once", () => {
    const s = memoryStorage({ [SAVE_STORAGE_KEY]: SEED_SAVE });
    const t = new Tab(s);
    t.setRound(fugazzaAtBake({ onion: 20 }));
    const mine = s.getItem(SAVE_STORAGE_KEY)!;
    s.setItem(SAVE_STORAGE_KEY, `${mine} `);
    expect(reasonOf(t.bake())).toEqual({ status: "blocked", block: "stale-save" });
    expect(t.state.phase).toBe("BAKE");
    expect(onion(t)).toBe(20);
    s.setItem(SAVE_STORAGE_KEY, mine);
    expect(t.bake().status).toBe("committed");
    expect(onion(t)).toBe(15);
    expect(t.bake().status).toBe("ignored"); // no second consumption
  });

  it("A2: a real newer save is never overwritten; a reload commits exactly once", () => {
    const s = memoryStorage({ [SAVE_STORAGE_KEY]: SEED_SAVE });
    const a = new Tab(s);
    a.setRound(fugazzaAtBake({ onion: 20 }));
    const newer = JSON.stringify({ ...JSON.parse(s.getItem(SAVE_STORAGE_KEY)!), pitzBalance: 999 });
    s.setItem(SAVE_STORAGE_KEY, newer);
    expect(reasonOf(a.bake())).toEqual({ status: "blocked", block: "stale-save" });
    expect(s.getItem(SAVE_STORAGE_KEY)).toBe(newer);
    const b = new Tab(s.view());
    b.setRound(fugazzaAtBake({ onion: 20 }, { base: b.state }));
    expect(b.bake().status).toBe("committed");
    expect(b.bake().status).toBe("ignored");
    expect(onion(b)).toBe(15);
  });

  for (const mode of ["wrong-readback", "readback-throws"] as const) {
    it(`B (gap): write lands but verification fails (${mode}) -> later writes in the SAME tab get stale-save`, () => {
      const inner = memoryStorage({ [SAVE_STORAGE_KEY]: SEED_SAVE });
      let armed = false;
      let wrote = false;
      const s = {
        ...inner,
        setItem: (k: string, v: string) => {
          inner.setItem(k, v);
          if (armed) wrote = true;
        },
        getItem: (k: string) => {
          if (armed && wrote) {
            armed = false;
            if (mode === "readback-throws") throw new Error("transient");
            return SEED_SAVE;
          }
          return inner.getItem(k);
        },
      };
      const t = new Tab(s);
      t.setRound(fugazzaAtBake({ onion: 20 }));
      armed = true;
      expect(t.bake().status).toBe("refused"); // mismatch / unavailable, though the text is stored
      expect(onion(t)).toBe(15);
      expect(t.bake().status).toBe("committed"); // retry: nothing left to write, reported ok
      // Known gap: expectedRaw never caught up with the landed text, so the next real write is refused.
      expect(reasonOf(t.cutAndConfirm())).toEqual({ status: "blocked", block: "stale-save" });
    });
  }
});
