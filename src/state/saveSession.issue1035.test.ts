import { beforeEach, describe, expect, it } from "vitest";
import { SAVE_STORAGE_KEY } from "./persistence";
import { resetSaveSessionsForTests } from "./saveSession";
import { SAVE_DIAGNOSTICS_LIMIT, getSaveAttempts, resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { memoryStorage } from "./testSupport/memoryStorage";
import { SEED_SAVE, Tab, fugazzaAtBake } from "./testSupport/r8Harness";

/**
 * Issue #1035: the characterization from PR #1043, folded into the fix. A / A2 (a transient refusal, a true conflict) are
 * unchanged; B was the gap (a landed write whose verification misread) and now asserts it is closed. Records only step /
 * outcome / reason, never save text.
 */
const onion = (t: Tab) => (t.stored().inventory as Record<string, number>).onion;
const reasonOf = (step: { status: string }) => (step as { commit?: { block?: string; failure?: string } }).commit;

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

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
    it(`B (fixed): write lands but verification misreads once (${mode}) -> committed, and later writes in the SAME tab are not refused`, () => {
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
      expect(t.bake().status).toBe("committed"); // the re-read finds the written text
      expect(onion(t)).toBe(15);
      expect(t.bake().status).toBe("ignored"); // no second consumption
      expect(t.cutAndConfirm().status).toBe("committed"); // was: refused / stale-save
      expect(getSaveAttempts().map((a) => a.outcome)).toEqual(["ok", "ok"]);
    });
  }

  it("B2: verification misreads AND the text is really not there -> still refused, nothing double-consumed on retry", () => {
    const inner = memoryStorage({ [SAVE_STORAGE_KEY]: SEED_SAVE });
    let drop = true;
    const s = { ...inner, setItem: (k: string, v: string) => (drop && v.includes("pendingRound") ? undefined : inner.setItem(k, v)) };
    const t = new Tab(s);
    t.setRound(fugazzaAtBake({ onion: 20 }));
    expect(reasonOf(t.bake())).toEqual({ status: "failed", failure: "dropped" });
    expect(onion(t)).toBe(20);
    drop = false;
    expect(t.bake().status).toBe("committed");
    expect(onion(t)).toBe(15);
  });

  it("B3: a foreign write between our write and the re-read is NOT adopted (true conflict stays protected)", () => {
    const inner = memoryStorage({ [SAVE_STORAGE_KEY]: SEED_SAVE });
    let armed = false;
    let wrote = false;
    const foreign = JSON.stringify({ ...JSON.parse(SEED_SAVE), pitzBalance: 999 });
    const s = {
      ...inner,
      setItem: (k: string, v: string) => {
        inner.setItem(k, v);
        if (armed) wrote = true;
      },
      getItem: (k: string) => {
        if (armed && wrote) {
          armed = false;
          inner.setItem(k, foreign);
        }
        return inner.getItem(k);
      },
    };
    const t = new Tab(s);
    t.setRound(fugazzaAtBake({ onion: 20 }));
    armed = true;
    expect(t.bake().status).toBe("refused");
    expect(inner.getItem(SAVE_STORAGE_KEY)).toBe(foreign);
    expect(reasonOf(t.bake())).toEqual({ status: "blocked", block: "stale-save" });
    expect(inner.getItem(SAVE_STORAGE_KEY)).toBe(foreign);
  });

  it("diagnostics hold step / reason / round / phase / length and never the save text, capped at the limit", () => {
    const s = memoryStorage({ [SAVE_STORAGE_KEY]: SEED_SAVE });
    const t = new Tab(s);
    t.setRound(fugazzaAtBake({ onion: 20 }));
    s.setItem(SAVE_STORAGE_KEY, `${s.getItem(SAVE_STORAGE_KEY)!} `);
    t.bake();
    const [attempt] = getSaveAttempts();
    expect(attempt).toMatchObject({ step: "bake", outcome: "blocked", reason: "stale-save", roundId: "round-1", length: null });
    expect(JSON.stringify(getSaveAttempts())).not.toContain("pitzBalance");
    for (let i = 0; i < SAVE_DIAGNOSTICS_LIMIT + 5; i += 1) t.bake();
    expect(getSaveAttempts()).toHaveLength(SAVE_DIAGNOSTICS_LIMIT);
  });
});
