import { beforeEach, describe, expect, it } from "vitest";
import { createDefaultSave, loadSave, persistDex, persistProgress, SAVE_STORAGE_KEY, type ProgressionSnapshot } from "./persistence";
import { applyDecline, applyRegularService, startKodawariRequest } from "./regulars";
import { resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { resetSaveSessionsForTests } from "./saveSession";
import { EMPTY_REGULARS_SAVE, serializeRegularsSave, type RegularsSaveState } from "./save/regularsSave";
import { memoryStorage } from "./testSupport/memoryStorage";

/**
 * 常連システム 1.0 PR-1 §9「セーブの往復・fail-soft・2 タブのマージ・ロールバック」: ./regulars.ts の純関数が作った状態を、
 * M2-1 で実装済みのセーブ項目 `regulars`（./save/regularsSave.ts・./persistence.ts）にそのまま載せられることを、本物の保存層で確かめる。
 * キー `teto-pizza-save-v1`・`schemaVersion: 2` は変えない。読み書きの規則そのものは ./save/regularsSave.test.ts と
 * ./persistence.m2.test.ts が固定している。
 */

const stored = (s: ReturnType<typeof memoryStorage>) => JSON.parse(s.getItem(SAVE_STORAGE_KEY) ?? "null") as Record<string, unknown>;
const snapshot = (extra: Partial<ProgressionSnapshot> = {}): ProgressionSnapshot => {
  const d = createDefaultSave();
  return {
    dex: d.dex,
    pitzBalance: d.pitzBalance,
    ownedIngredientIds: d.ownedIngredientIds,
    inventory: d.inventory,
    starterGrantClaimedRecipeIds: d.starterGrantClaimedRecipeIds,
    ...extra,
  };
};

/** フミさんに★3 を n 回出した状態（節目 1 = 満足度 15 に 5 回で届く）。 */
function servedFumi(times: number, from: RegularsSaveState = EMPTY_REGULARS_SAVE): RegularsSaveState {
  let s = from;
  for (let i = 0; i < times; i++) s = applyRegularService(s, { orderId: `board-${i + 1}`, recipeId: "margherita", recipeStage: 1, stars: 3, conditionMet: false }).state;
  return s;
}

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("常連 PR-1: 純関数の状態をセーブに載せる", () => {
  it("提供・リクエスト・断るの後の状態が、キーと版を変えずに書かれ、そのまま読み戻せる", () => {
    let s = servedFumi(5);
    s = startKodawariRequest(s, { customerKey: "fumi", orderId: "board-9", line: 2 })!.state;
    s = applyDecline(s, "board-8").state;
    const storage = memoryStorage();
    persistProgress(snapshot({ regulars: s }), storage);
    const raw = stored(storage);
    expect(raw.schemaVersion).toBe(2);
    expect(raw.regulars).toEqual(serializeRegularsSave(s));
    expect(raw.regulars).toMatchObject({
      v: 1,
      byCustomer: { fumi: { sat: 15, served: 5, ms: [1], req: 0, reqAt: 0 } },
      boardServed: 5,
      declineAt: 7,
      requests: [{ id: "rq-1", kind: "KODAWARI", customer: "fumi", orderId: "board-9", line: 2 }],
      nextRequestSeq: 2,
    });
    expect(loadSave(storage).regulars).toEqual(s);
  });

  it("既存セーブ互換: regulars の無いセーブは全員 0 から（D-18）で、純関数はそこから始められる", () => {
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify({ schemaVersion: 2, dex: [], pitzBalance: 120 }) });
    const save = loadSave(storage);
    expect(save.regulars).toBeUndefined();
    const { state, credit } = applyRegularService(save.regulars ?? EMPTY_REGULARS_SAVE, {
      orderId: "board-1",
      recipeId: "margherita",
      recipeStage: 1,
      stars: 4,
      conditionMet: false,
    });
    expect(credit).toMatchObject({ before: 0, after: 4 });
    persistProgress(snapshot({ pitzBalance: 120, regulars: state }), storage);
    const after = stored(storage);
    expect(after.pitzBalance).toBe(120);
    expect(loadSave(storage).regulars).toEqual(state);
  });

  it("フラグ OFF の現状: 常連を持たない書き込みは regulars を作らない（既定値は書かない）", () => {
    const storage = memoryStorage();
    persistProgress(snapshot({ pitzBalance: 30 }), storage);
    persistProgress(snapshot({ pitzBalance: 30, regulars: EMPTY_REGULARS_SAVE }), storage);
    expect(stored(storage)).not.toHaveProperty("regulars");
  });

  it("2 タブ: 古いタブの書き込みは新しいタブの進行（下がった満足度を含む）を巻き戻さず、節目の台帳は残る", () => {
    const storage = memoryStorage();
    const common = servedFumi(4); // sat 12, served 4
    // タブ A: 節目 1 に届いた後に★1（満足度は下がる）
    let a = servedFumi(1, common); // sat 15, ms [1]
    a = applyRegularService(a, { orderId: "board-20", recipeId: "margherita", recipeStage: 1, stars: 1, conditionMet: false }).state; // sat 13, served 6
    persistProgress(snapshot({ regulars: a }), storage);
    // タブ B: 共通の古い状態のまま（served 4）で書く
    persistProgress(snapshot({ regulars: common }), storage);
    const merged = loadSave(storage).regulars!;
    expect(merged.byCustomer.fumi).toEqual({ sat: 13, served: 6, ms: [1], req: 0, reqAt: 0 });
    // 読み直した状態で節目 1 に再び届いても払わない
    const again = applyRegularService(servedFumi(1, merged), { orderId: "board-30", recipeId: "margherita", recipeStage: 1, stars: 3, conditionMet: false });
    expect(again.state.byCustomer.fumi?.ms).toEqual([1]);
    expect(again.credit?.milestones).toEqual([]);
  });

  it("2 タブで別々に同じ節目へ届いても、マージ後の台帳は 1 つ（union）", () => {
    const storage = memoryStorage();
    const common = servedFumi(4);
    const a = servedFumi(1, common);
    const b = applyRegularService(common, { orderId: "board-40", recipeId: "margherita", recipeStage: 1, stars: 5, conditionMet: true }).state;
    expect(a.byCustomer.fumi?.ms).toEqual([1]);
    expect(b.byCustomer.fumi?.ms).toEqual([1]);
    persistProgress(snapshot({ regulars: a }), storage);
    persistProgress(snapshot({ regulars: b }), storage);
    const merged = loadSave(storage).regulars!;
    expect(merged.byCustomer.fumi).toEqual({ sat: 18, served: 5, ms: [1], req: 0, reqAt: 0 });
  });

  it("ロールバック: regulars を知らない書き込み（常連を持たないスナップショット・図鑑だけの保存）でも regulars は消えない", () => {
    const storage = memoryStorage();
    const s = servedFumi(5);
    persistProgress(snapshot({ regulars: s }), storage);
    const before = stored(storage).regulars;
    persistProgress(snapshot({ pitzBalance: 999 }), storage);
    persistDex(createDefaultSave().dex, storage);
    expect(stored(storage).regulars).toEqual(before);
    expect(loadSave(storage).regulars).toEqual(s);
  });
});
