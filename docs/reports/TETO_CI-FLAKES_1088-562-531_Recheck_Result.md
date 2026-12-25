# CI 間欠失敗 3 件（#1088 / #562 / #531）現行 main 再確認レポート

- **調査日**: 2026-12-25
- **対象 `main` HEAD**: `0af91af`（`fix(dex): 図鑑の役割の区切りを広げ、ヒント折りたたみを44pxにする（Refs #973） (#1370)`）
- **変更種別**: docs-only（本レポートの追加のみ。製品コード・テストコード・しきい値・timeout・retry・CI 設定は一切変更していない）
- **HV（動画・Before/After スクリーンショット）**: 対象外（UI/UX/ゲームプレイ変更なし）
- **関連 Issue**: Refs #1088 #562 #531（いずれも本作業ではクローズしない。開閉は Owner 判断）
- **重複確認**: オープン中の Draft PR #1321 が #1088 を記録のみ再確認しているが、そちらは WebKit 未実行。本レポートはローカル WebKit 実測と 2026-12-16 対処後の CI 履歴を合わせて 3 件をまとめて記録する。

## 結論サマリー

| Issue | 対象 spec / テスト | 現行 `main` 判定 | 主な根拠 |
|---|---|---|---|
| **#1088** | `e2e/square-pizza-bake-d2b1.spec.ts:135`（`corner 8,8 is baked`、期待 `> 30` / 実測 `27`） | **再現せず（既対処・再発 0 件）** | `6596301`（焼成確定待ち・連続 2 枚一致）＋`433faad`（煙装飾の除外・残存アニメーション出力）適用済み。ローカル WebKit 計 **12/12 pass**（5 回反復×2 viewport＋フル実行）、2026-12-16 以降の CI 222 run で失敗 **0 件** |
| **#562** | `e2e/pizza-cutting-phase4b.spec.ts:47`（Scenario A、`切り終わる` click 30s timeout） | **再現せず（再発 0 件・診断待機中）** | `b8b2dbe` で `failureEvidence`＋`watched(...)` 診断を導入済み（挙動・timeout 不変）。ローカル WebKit（`--workers=1`）で Scenario A 5 回反復×2 viewport **10/10 pass**・全シナリオ **9/9 pass**、2026-12-16 以降の CI 222 run で失敗 **0 件** |
| **#531** | `e2e/sauce-gauge-489.spec.ts:133`（`holding to empty stops the sauce` 30s timeout / `mouse.up: Page closed`） | **再現せず（既対処・再発 0 件）** | `b8b2dbe` で固定長押し（3200ms）を状態シグナル待ち（`aria-valuenow="0"`）へ変更＋`diagMouse` / `failureEvidence` 導入済み。ローカル WebKit 計 **12/12 pass**（5 回反復×2 viewport＋フル実行）、2026-12-16 以降の CI 222 run で失敗 **0 件** |

いずれも現行 `main` で再現しなかったため、推測によるコード修正・しきい値緩和・timeout 延長・retry 追加・skip は行っていない。

---

## 1. CI 履歴の確認（2026-12-16 対処後〜2026-12-25）

`e2e-webkit.yml` について、`433faad`（2026-12-16 08:24:01 UTC）および `b8b2dbe`（2026-12-16 06:30:47 UTC）が `main` にマージされた以降の実行履歴を集計した。

- **集計期間**: 2026-12-16T08:24:01Z 〜 2026-12-25T10:31:27Z
- **総 run 数**: **222 run**（`success`: 184、`failure`: 16、`cancelled`: 21、`in_progress`: 1）
  - うち `main` ブランチへの push によるフル WebKit 実行: **83 run**（`success`: 77、`failure`: 6）
- **失敗ログ走査**: 直近の失敗 run 25 件（2026-12-15T05:35:18Z 〜 2026-12-25T03:15:30Z、上記 16 件をすべて包含）の失敗ジョブのログを走査した結果:
  - `e2e/square-pizza-bake-d2b1.spec.ts`: **0 件**
  - `e2e/pizza-cutting-phase4b.spec.ts`: **0 件**
  - `e2e/sauce-gauge-489.spec.ts`: **0 件**
  - （参考）テスト失敗行が出なかった 3 件（run `51382736002` / `51382559504` / `50795730015`）はいずれも `Install WebKit (with system deps; timeout + 1 retry)` ステップでのインフラ失敗。
  - （参考）直近 `main` run（`51715509275` / `51715028768`、`webkit-360x800 shard 3/4`）での `pizza-cutting-phase4b.spec.ts` 実測所要時間: Scenario A 12.1s〜13.5s、B 16.7s〜19.2s、C 15.8s〜19.3s、D 12.0s〜13.8s、E 9.7s〜11.5s（いずれも 30s 予算に対して余裕あり）。

---

## 2. ローカル実測結果（`main` `0af91af`）

- **実行環境**: Ubuntu 24.04（4 vCPU）、Playwright `1.65.2`、`/opt/ms-playwright/webkit-2388` および `chromium-1255`

### 2.1 ローカル WebKit（対象テスト 5 回反復 × 2 viewport、`--workers=1`）

| Issue | テスト | `webkit-390x844` | `webkit-360x800` | 結果 |
|---|---|---|---|---|
| #1088 | `square-pizza-bake-d2b1.spec.ts:135`（`char overlay and char spots...`） | 5/5 pass（22.0s〜25.9s） | 5/5 pass（19.3s〜21.6s） | **10/10 pass** |
| #531 | `sauce-gauge-489.spec.ts:133`（`holding to empty stops the sauce...`） | 5/5 pass（13.1s〜15.8s） | 5/5 pass（12.6s〜13.2s） | **10/10 pass** |
| #562 | `pizza-cutting-phase4b.spec.ts:47`（Scenario A Margherita） | 5/5 pass（21.1s〜24.3s） | 5/5 pass（20.1s〜20.9s） | **10/10 pass**（`[diag]` 遅延警告なし） |

### 2.2 ローカル WebKit（対象 3 spec 全体実行）

- `square-pizza-bake-d2b1.spec.ts`（3 テスト × 2 viewport、`--workers=2`）: **6/6 pass**（13.5s〜30.5s）
- `sauce-gauge-489.spec.ts`（8 テスト × 2 viewport、`--workers=2`）: **16/16 pass**（8.6s〜19.1s）
- `pizza-cutting-phase4b.spec.ts`（5 シナリオ × 2 viewport、C は 360×800 のみ、`--workers=1`）: **9/9 pass**（1 skipped、19.2s〜31.1s）
  - **補足（環境差の記録）**: 初回に `--workers=2` かつ Vite dev server コールドスタートで 3 spec を同時実行した際は、本 VM（4 vCPU・ソフトウェア描画 WebKit）の CPU 競合により `pizza-cutting-phase4b.spec.ts` 7/9 が 30s 予算切れとなった（`paintSauceRing` / `cutThreeLines` / `RESULT` 遷移の各操作が一様に遅延）。`--workers=1` では全 9 件 pass、さらに Scenario A の 5 回反復も 10/10 pass（20.1s〜24.3s）であり、GitHub Actions CI では同テストが 12.1s〜13.5s で完了している。Issue #562 の「単一 `切り終わる` click が actionability 待ちで 30s ハングする」現象は再現していない。

### 2.3 ローカル Chromium（参考確認、`--workers=2`）

- 対象 3 spec × 2 viewport（`iphone-390x844` / `iphone-360x800`）: **31/31 pass**（1 skipped、全テスト正常通過）

---

## 3. Issue ごとの整理と Owner 判断事項

1. **#1088（`square-pizza-bake-d2b1` corner 判定）**
   - `6596301`・`433faad` 以降の CI 222 run・ローカル WebKit 12/12 回とも再現なし。既対処済みとみられる（PR #1321 の判定とも整合）。
   - Owner 判断: クローズしてよいか（もし将来 `no animation or transition still running in the dough` で落ちた場合は `433faad` の失敗メッセージで残存アニメーションの実体を特定できる）。
2. **#562（`pizza-cutting-phase4b` Scenario A 30s timeout）**
   - 2026-12-16 `b8b2dbe` 以降の CI 222 run・ローカル WebKit 12/12 回とも再現なし。ただし低頻度の WebKit 停止系（#394 系）は根本原因未特定のままのため、`failureEvidence` / `watched(...)` の診断はそのまま維持するのが妥当。
   - Owner 判断: クローズするか、#394 へ統合・または再発監視として OPEN 維持するか。
3. **#531（`sauce-gauge-489` holding to empty 30s timeout）**
   - `b8b2dbe` による状態シグナル同期化以降の CI 222 run・ローカル WebKit 12/12 回とも再現なし。
   - Owner 判断: クローズするか、#394 系の監視として OPEN 維持するか。
