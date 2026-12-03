# Issue #982 画面2（特別注文ロック画面）：画面の埋まり方 再改修 — Result Report

- 日付: 2026-12-03
- Issue: #982（画面2：特別注文ロック画面のみ実装。画面1 は #983 でマージ済み、画面3・legacy モード仕様変更は対象外）
- ベース `main`: `c73e029`
- ブランチ: `feat/special-order-locked-fill-982`
- 参考モック（仕様）: `docs/ui-review-2026-12-02/special-order-mock.jpg`
- 対象: 特別注文（ディナーミッション）ロック画面の表示追加とレイアウト調整のみ（`src/state/dinnerView.ts`、`src/screens/DinnerMissionScreen.tsx`、`src/App.css`）。解放判定ロジック・報酬・制限時間・★ゲート・セーブ形式（`teto-pizza-save-v1`）・解放済みカード／詳細画面は未変更。

---

## 1. 変更内容

| 要件（Issue #982 画面2） | 変更前（`c73e029`） | 変更後（本 PR） |
|---|---|---|
| 「次の解放」カードより下の連続した空白を **120px 以下**（390×844） | 390×844 全未解放で「次の解放」カード下端→画面下端が **172.6px**（フッター上端までの連続空白 **127.7px**）、360×800 で **206.4px**（連続空白 **172.9px**） | 各ロック中カードへの進捗ストリップ追加と縦余白・パディング再配分により、390×844 全未解放で「次の解放」カード下端→画面下端を **71.9px**（フッター上端までの連続空白 **31.0px**）へ圧縮。360×800 も **92.4px**（連続空白 **58.2px**）、1解放＋1未解放も 390×844 **101.6px** / 360×800 **103.1px** ですべて **120px 以下**・1 画面スクロールなしを達成 |
| 各ロック中ミッションカードにそのミッション自体の進捗（x/4＋あと N 品）を表示 | 「作るピザ（ピザ 4 種類）」と「解放条件（あとN品メニュー開発すると解放）」のみで、対象 4 品のうち何品満たしたかが見えなかった | 各ロック中カードに `.dinner-mission-card__progress` を追加し、shop モードでは **`メニュー入り x/4品`＋`あとN品`**（legacy では `発見済み x/4種類`＋`あとN種類`）と 4 分割セグメントバーを表示。中盤（5/12）で特別注文 1（`3/4品`・`あと1品`）と特別注文 2（`2/4品`・`あと2品`）が一目で区別でき、初期状態（両方 `1/4品`・`あと3品`）の理由も明快化 |
| 対象レシピ名は解放まで伏せる（既存プライバシー仕様の維持） | `dinnerMissionCardView` は未解放時に件数のみ返却し、未発見レシピ名・説明・ID を一切 DOM に出さない | 新設の `dinnerLockedCardProgress` も既存の `totalTargets` / `undiscoveredCount` のみから導出（レシピ ID・名称・説明には一切触れない）。Unit / E2E で未発見レシピ情報の DOM 非出力を検証済み |

### Issue 文言と実解放条件の整合について（重要）

- Issue #982 本文ではロック中カードの進捗表記例として「発見済み x/4 品＋あと N 品」と記載されているが、shop モードにおける実際の解放条件（`dinnerMissionUnlock` + `dinnerMenuMembership` → `isOnShopMenu`）は **「対象レシピ 4 品がすべてメニュー入りしていること」** である（初期メニューのマルゲリータや `grantedMenuRecipeIds` の付与メニューは未発見・未調理でもメニュー入り扱い、段階未解放の「判明」レシピは未達成扱い）。
- 解放判定ロジックを変更せず表示を実装条件に一致させるため、件数は `dinnerMissionCardView`（＝`dinnerMissionUnlock`）が返す実条件そのまま（`completedTargets = totalTargets - undiscoveredCount`）から導出し、shop モードのラベルも実条件と一致する **`メニュー入り x/4品`＋`あとN品`** としている（新規セーブ直後で図鑑が空でも `メニュー入り 1/4品`＋`あと3品` となり、`1 + 3 = 4` が常に成立する）。legacy モードは実際の解放条件（`isDiscovered`）に合わせて `発見済み x/4種類`＋`あとN種類` を表示する。

### 変更ファイル

- `src/state/dinnerView.ts` — 純粋ヘルパー `DinnerLockedCardProgressView` / `dinnerLockedCardProgress` を追加（既存 `DinnerMissionCardView` 型・解放判定は未変更）
- `src/screens/DinnerMissionScreen.tsx` — ロック中カード内にミッション別進捗ブロック（`.dinner-mission-card__progress`、`data-testid="dinner-mission-progress"`、ラベル＋残数バッジ＋4 分割セグメントバー）を追加
- `src/App.css` — `.dinner-mission-card__progress` 系スタイル追加、および `.dinner-goal-area` / `.dinner-progress-card` / `.dinner-preview-card` / `@media (max-height: 810px)` の縦余白配分を調整
- テスト追加・更新:
  - `src/state/dinnerView.test.ts` — `dinnerLockedCardProgress` の単体テスト追加（新規セーブ空図鑑・付与メニュー・プライバシー検証）
  - `src/screens/DinnerMissionScreen.shop.test.tsx` — shop モードでのミッション別進捗表示（初期 1/12・新規空図鑑 0/12・付与メニュー・中盤 5/12・1 解放＋1 未解放・DOM 非ネタバレ）を追加
  - `src/screens/DinnerMissionScreen.test.tsx` — legacy モードでの `発見済み x/4種類`＋`あとN種類` と非ネタバレ検証を追加
  - `e2e/dinner-locked-965.spec.ts` — 初期 1/12 テスト追加、各ロック中カードの進捗検証、および「次の解放」カード下端→画面下端（`<= 120px`）・フッター上端までの連続空白（`<= 120px`）アサーションを追加

---

## 2. 空白実測値（px）の Before / After 比較（Chromium / `vite preview` 本番ビルド）

- **画面下端までの空白（`winH - previewBottom`）**: 「次の解放」カード（`[data-testid="dinner-next-preview"]`）下端からビューポート下端までの距離（フッターを含まない厳格測定）
- **フッターまでの連続空白（`footerTop - previewBottom`）**: 「次の解放」カード下端から下部応援文（`.dinner-progress-footer`）上端までの純粋な空白距離

| ビューポート・状態 | 区分 | `scrollH / clientH` | `scrollW / clientW` | `previewBottom` | 「次の解放」下→画面下端 | 「次の解放」下→フッター上端（連続空白） | 判定（≤ 120px） |
|---|---|---:|---:|---:|---:|---:|---|
| 390×844 全未解放・初期（1/12） | Before (`c73e029`) | 844 / 844 | 390 / 390 | 671.4px | 172.6px | 127.7px | 未達 |
| **390×844 全未解放・初期（1/12）** | **After** | **844 / 844** | **390 / 390** | **772.1px** | **71.9px** | **31.0px** | **PASS** |
| 360×800 全未解放・初期（1/12） | Before (`c73e029`) | 800 / 800 | 360 / 360 | 593.6px | 206.4px | 172.9px | 未達 |
| **360×800 全未解放・初期（1/12）** | **After** | **800 / 800** | **360 / 360** | **707.6px** | **92.4px** | **58.2px** | **PASS** |
| 390×844 全未解放・中盤（5/12） | Before (`c73e029`) | 844 / 844 | 390 / 390 | 671.4px | 172.6px | 127.7px | 未達 |
| **390×844 全未解放・中盤（5/12）** | **After** | **844 / 844** | **390 / 390** | **772.1px** | **71.9px** | **31.0px** | **PASS** |
| 360×800 全未解放・中盤（5/12） | Before (`c73e029`) | 800 / 800 | 360 / 360 | 593.6px | 206.4px | 172.9px | 未達 |
| **360×800 全未解放・中盤（5/12）** | **After** | **800 / 800** | **360 / 360** | **707.6px** | **92.4px** | **58.2px** | **PASS** |
| 390×844 1解放＋1未解放（4/12） | Before (`c73e029`) | 844 / 844 | 390 / 390 | 698.0px | 146.0px | 101.1px | 未達 |
| **390×844 1解放＋1未解放（4/12）** | **After** | **844 / 844** | **390 / 390** | **742.4px** | **101.6px** | **60.7px** | **PASS** |
| 360×800 1解放＋1未解放（4/12） | Before (`c73e029`) | 800 / 800 | 360 / 360 | 630.3px | 169.7px | 136.2px | 未達 |
| **360×800 1解放＋1未解放（4/12）** | **After** | **800 / 800** | **360 / 360** | **696.9px** | **103.1px** | **68.9px** | **PASS** |
| **390×844 全解放（6/12・回帰確認）** | **Before / After** | **844 / 844** | **390 / 390** | — | — | — | **完全一致（bodyBottom 392.8px）** |

---

## 3. Before / After スクリーンショット

保存先: `docs/reports/screenshots/special-order-locked-982/`

| 状態 | 390×844 Before / After | 360×800 Before / After |
|---|---|---|
| 全未解放・初期（1/12） | [Before](screenshots/special-order-locked-982/before-locked-fresh-390x844.png) / [After](screenshots/special-order-locked-982/after-locked-fresh-390x844.png) | [Before](screenshots/special-order-locked-982/before-locked-fresh-360x800.png) / [After](screenshots/special-order-locked-982/after-locked-fresh-360x800.png) |
| 全未解放・中盤（5/12） | [Before](screenshots/special-order-locked-982/before-locked-progress-390x844.png) / [After](screenshots/special-order-locked-982/after-locked-progress-390x844.png) | [Before](screenshots/special-order-locked-982/before-locked-progress-360x800.png) / [After](screenshots/special-order-locked-982/after-locked-progress-360x800.png) |
| 1解放＋1未解放（4/12） | [Before](screenshots/special-order-locked-982/before-one-unlocked-390x844.png) / [After](screenshots/special-order-locked-982/after-one-unlocked-390x844.png) | [Before](screenshots/special-order-locked-982/before-one-unlocked-360x800.png) / [After](screenshots/special-order-locked-982/after-one-unlocked-360x800.png) |
| 全解放（6/12・回帰確認） | [Before](screenshots/special-order-locked-982/before-all-unlocked-390x844.png) / [After](screenshots/special-order-locked-982/after-all-unlocked-390x844.png) | — |

---

## 4. テスト結果（ローカル対象テスト、全量は PR の CI に委任）

- `npm run lint` (`oxlint`): PASS（0 errors、新規警告 0）
- `npm run build` (`tsc -b && vite build`): PASS
- Vitest（対象 13 files / **312 tests ALL PASS**）:
  - Dinner 関連（7 files / 123 tests）: `dinnerView.test.ts`, `DinnerMissionScreen.test.tsx`, `DinnerMissionScreen.shop.test.tsx`, `App.dinner.test.tsx`, `gameReducer.shopPhase3e.test.ts`, `dinnerMission.test.ts`, `dinnerRun.test.ts`
  - shop / legacy 文言回帰（3 files / 35 tests）: `shopModelUi.phase2b.test.tsx`, `shopModelUi.phase2b.legacy.test.tsx`, `shopModelUi.phase3b.test.tsx`
  - セーブ互換性（3 files / 154 tests）: `persistence.test.ts`, `persistence.dinnerMissionRecords.test.ts`, `persistence.forwardCompat.test.ts`
- Playwright E2E（対象 3 specs、`iphone-390x844` + `iphone-360x800` 計 **18 tests ALL PASS**）:
  - `e2e/dinner-locked-965.spec.ts`（8/8: 初期 1/12・中盤 5/12・1解放＋1未解放・全解放、1 画面収まり・空白 ≤ 120px・ミッション別進捗・非ネタバレ）
  - `e2e/shop-dinner-3e.spec.ts` ロック／詳細（4/4）
  - `e2e/dinner-mission.spec.ts` ロック／材料不足／時間未調整（6/6）

---

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `teto-special-order-locked-982_390x844.webm` | 390×844 | 29.24s | 1.54 MB | PASS |

- Download: セッション内生成済み（リポジトリには未コミット：`artifacts/review/teto-special-order-locked-982_390x844.webm`）。本番ビルド `vite preview`（Chromium）で撮影。
- 形式・コーデック: WebM / VP8（`libvpx`, `yuv420p`, `390×844`, `25 fps`, `1,535,063 bytes`）。Playwright 同梱 `ffmpeg` に `libx264` / MP4 muxer が含まれないため WebM のまま保持（`TETO_HUMAN-VERIFICATION-POLICY.md` §5 準拠）。

Video Verification: PASS（`ffmpeg` で `vp8` / `390×844` / `29.24s` / `1,535,063 bytes` を確認し、5s・13s・21s・24s・28s のフレームを抽出して全シーン欠けなしを目視検証済み）

### この動画で確認できる観点

- 初期状態（1/12 品）でホームから「特別注文」へ入り、ロック中カード 2 枚がそれぞれ `メニュー入り 1/4品`＋`あと3品` と 4 分割メーターを表示し、「次の解放」カード下の空白が圧縮されて 1 画面に収まっていること（ロック中カードをタップしても遷移しないこと）
- 中盤状態（5/12 品）で特別注文 1（`メニュー入り 3/4品`＋`あと1品`）と特別注文 2（`メニュー入り 2/4品`＋`あと2品`）の進捗が一目で区別でき、対象レシピ名が伏せられたままであること
- 1解放＋1未解放状態（4/12 品）で特別注文 1 をタップして詳細画面（`06:00`・`★3 以上`・スタート有効）へ遷移・復帰でき、特別注文 2 が `メニュー入り 2/4品`＋`あと2品` と「次の解放：特別注文 2」で 1 画面に収まっていること
- 全解放状態（6/12 品）で進捗パネルが非表示になり、従来の解放後レイアウトが維持されていること
