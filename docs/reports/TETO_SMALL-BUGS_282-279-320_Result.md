# 小さいバグ候補 #282 / #279 / #320 現行 `main` 再確認・仕様判断整理レポート

- 確認日: 2026-12-24
- 確認ベース: `main` (`7aacc0e`)
- 結論サマリ: **3件とも製品コードは変更しない**（#282 は主要症状が既に対策済みで再現せず＋残論点は仕様判断、#279 は設計・Owner Decision 待ち、#320 は仕様判断待ちかつ既存 Draft PR #1274 あり）。

---

## 1. Issue #282（複数タブでのセーブ整合：Pitz 残高が後勝ちになる）

- **判定**: **再現せず（通常アプリ経路は対策済み）／残論点は仕様判断（未実装）**
- **現行 `main` の根拠**:
  - `src/state/saveSession.ts`: Save Protection PR-3 (#560) により、起動時の読込テキスト（`expectedRaw`）をタブセッションごとに保持し、書き込み直前の保存文字列と不一致なら `stale-save` で書き込みを拒否する（Issue #282 コメントの推奨案 **A2 文字列 CAS + D 操作拒否** を実装済み）。
  - `src/state/persistence.ts` (`persistProgress`): `checkSaveSession(storage, currentRaw) === "stale-save"` を検知すると書き込みを行わず `blocked: "stale-save"` を返す。
  - `src/App.tsx`: Issue #1091 により `window.addEventListener("storage", ...)` で別タブの書き込みを即時検知し、書き込み試行前（HOME・ラウンド中とも）に `SaveNoticeBanner` で `stale-save` 警告と再読み込み導線を表示する（補助案 **B** も実装済み）。
  - `src/state/persistence.session.test.ts` (`describe("#282: a stale tab never overwrites what another tab saved")`): R2（Dex・Pitz 巻き戻り）、在庫・所持保護、P3/P4（ヒント購入の複製・払い戻し防止）、リロード後の再開、別タブの Reset、既知限界（`getItem`〜`setItem` の同一 JS ターン内非原子性）までテスト済み。
  - `src/state/persistence.compat.risks.test.ts`: セッションを使わない低レイヤー `loadSave` 経由の特性化テストは意図的に残されており、「絶対値 `pitzBalance` モデルを差分／取引台帳モデル（Option 3 / 案 E）へ変えるか」のみが未決の Owner Decision として記録されている。
- **判断材料と推奨案**:
  - 現行の **A2（文字列 CAS）＋ B（`storage` イベント即時検知）＋ D（書き込み拒否＋再読み込み案内）** で、後勝ちによる Pitz・Dex・在庫の巻き戻りおよび購入複製は防げている。
  - Option 3 / 案 E（経済全体の取引・差分モデル化）は保存形式と全経済処理の改修を伴い規模・リスクが大きい。
  - **推奨**: 現行方式（A2+B+D）を正式採用として #282 をクローズする（追加実装なし）。

---

## 2. Issue #279（特別注文の壊れた記録の回復 UX・明示リセット方針）

- **判定**: **仕様判断待ち（バグではない・未実装）**
- **現行 `main` の根拠**:
  - Issue 本文に「**この Issue では実装しない。** DM-4-3 以降の blocker でもない。Owner Decision のための論点を記録しておくだけ。」と明記されている。
  - `src/state/dinnerMissionRecordsSave.ts`: DM-4-2 の fail-closed 方針どおり実装・テスト済み（`parseDinnerMissionRecords`, `isDinnerMissionRecordBlocked`, `dinnerRecordForSettlement`, `mergeDinnerMissionRecordsForWrite`）。壊れた record / container は削除・修復・上書きされず verbatim に保持され、当該ミッションの決済のみ `blocked` となる。他ミッション・他モードは影響を受けない。
  - `src/state/gameReducer.ts` (`dinnerSettle`): `access.blocked` のとき `{ kind: "BLOCKED", runKey, pitz: 0 }` を返し、Pitz 加算やレコード上書きを行わない。
  - `src/logic/progression/rankUpConditions.ts` (`clearedDinnerMissionIds`): `containerCorrupt` や `blockedMissionIds` に含まれるミッションはクリア扱いしない fail-closed。
  - `src/components/DinnerGameUi.tsx` (`DinnerResultOverlay`): `settlement?.kind === "SETTLED"` のときのみ報酬行を表示するため、`BLOCKED` 時に誤って報酬表示・付与されることはない。一方で、プレイヤーへの説明文言や Full Reset 以外の回復導線は未実装。
- **判断材料（6論点）と推奨案**:
  1. **Full Reset 以外の回復導線**: まずは **読み取り失敗の明示通知（UI 文言）のみ**を追加し、ミッション単位リセットは実害報告が出るまで見送る案が最も低リスク。
  2. **mission 単位リセットを許す場合**: 確認ダイアログ＋取り消せない旨の説明が必須。
  3. **`firstClearRewarded` の保護（OD-DM4-3 / V-1）**: 個別リセットを許す場合でも、再作成レコードは必ず `firstClearRewarded: true`（初回報酬再取得不可）とする。
  4. **壊れた raw record の扱い**: 個別リセット時は既存の quarantine パターン（`teto-pizza-save-v1.quarantine-v1.*`）同様に退避するか、現行どおり verbatim 保持。
  5. **ユーザーへの表示文言**: `DinnerResultOverlay`（`settlement?.kind === "BLOCKED"`）およびミッション選択／詳細で「記録を読み込めませんでした（報酬・記録更新は行われません）」等を表示する。
  6. **サポート／デバッグ導線**: 既存のセーブエクスポート機能と DEV State Editor での確認・報告導線を流用する。

---

## 3. Issue #320（構成失敗が確定しているピザは CUT 工程を省略するか）

- **判定**: **仕様判断待ち（未実装）／既存 Draft PR #1274 あり**
- **現行 `main` の根拠**:
  - Issue 本文に「**この Issue では実装を開始しない。** 順序は Fresh Audit → Owner Decision（Lunch Rush を含む）→ 実装。」と明記されている。
  - `src/state/gameReducer.ts` (`CONFIRM_BAKE`): 現在は `bakeCompletionFailure(completion)`（`UNDERBAKED` / `OVERBAKED`）のみで `postBake = []` にしており、構成失敗のみ（`MISSING_REQUIRED_INGREDIENT` / `INSUFFICIENT_REQUIRED_AMOUNT` / `INSUFFICIENT_SAUCE`）は CUT へ進む。
  - `src/mission/dinner/dinnerResultDetection.ts`: Dinner の `cutWaivedFor` は `INVALID_PIZZA` かつ同一焼き失敗理由のみ許可する fail-closed 設計。
  - **既存の重複 Draft PR**: `PR #1274`（`fix/320-skip-cut-on-composition-failure`、`[Draft・WIP・merge しない] feat(cut): Guided の構成失敗ピザは CUT を省略 (#320)`）が既に存在し、Guided（練習・ショップ注文）のみ構成失敗で CUT・FINISH 省略、Lunch Rush 対象外（2026-12-16 Owner 判断）、Dinner 対象外で実装・CI 通過済み（HV 未作成）。
- **モード別の判断材料と推奨案**:
  - **Guided（練習・ショップ注文）**: 構成失敗で結果が変わらず CUT は不要なため、CUT・FINISH を省略する方針（PR #1274）を推奨。UI/UX 挙動変更にあたるため、マージ前に HV（390×844 動画＋before/after スクショ）要否の Owner 判断が必要。
  - **Lunch Rush**: 競技時間・ランキング比較性（`lunch-rush-v1`）への影響があるため対象外維持（2026-12-16 Owner 判断）を推奨。
  - **Dinner**: Stage B 分類が `CONFIRM_BAKE` より後であること、`cutWaivedFor` / `CUT_PENDING` のソフトロックリスク、CUT 有無による識別情報 1bit 漏洩（#252 §13 リスク 2）があるため、対象外維持を推奨。
  - **自由調理（メニュー開発）**: 発見フローの挙動維持のため対象外。
  - **BELOW_MINIMUM_STARS**: Owner Decision 4 どおり CUT 維持。
  - **進め方の推奨**: 本 PR では実装せず、Owner が Guided 省略および HV 要否を確定した上で、既存の Draft PR #1274 をベースに進める（重複実装を避ける）。

---

## ローカルテスト実行結果

- `npx vitest run src/state/persistence.session.test.ts src/state/persistence.compat.risks.test.ts src/state/persistence.dinnerMissionRecords.test.ts src/state/gameReducer.dinnerSettlement.test.ts src/state/gameReducer.cutSkipFailedBake.test.ts src/logic/progression/rankUpConditions.test.ts src/state/saveNoticeCopy.test.ts`: **7 ファイル 206 件すべて pass**
- `npx tsc -b`: **pass**
