# Issue #1053: メニュー開発のピザ表示サイズが Android で改善されていない — Result

- 対象 Issue: [#1053](https://github.com/perusonao/teto-pizza-game/issues/1053)「メニュー開発のピザ表示サイズが Android で改善されていない（#1016/#1030 フォローアップ）」
- ブランチ: `fix/1053-android-menu-dev-pizza-size`
- 状態: **Draft PR・未 merge**（マージ判断は Owner。Production・共有 Preview は未変更）
- セーブ互換性・採点・レシピ/食材 ID: 無変更（`src/screens/GameScreen.tsx` のファミリー絞り込み行の配置判定と `src/App.css` の 2 行トレイ高さ安定化ルール、およびユニット・E2E テストの追加のみ）

---

## 1. 再現計測と原因特定（修正前 `main` `26f974d`）

在庫あり（食材 17 種所持＝2 行トレイ＋ページャ＋ファミリー絞り込み行あり）のメニュー開発（`?progression=shop`）と注文モードを、iPhone スタンドアロン PWA・Android 全画面・Android Chrome アドレスバー表示時・LINE 等 WebView に相当する可視高さで比較計測した（Playwright Chromium）。

### 原因の確定

1. **Android Chrome のアドレスバー＋システムナビにより `100dvh` が `<= 700px` 帯に縮小**
   - `.app-frame` は `height: 100dvh`、`.pizza-stage` は `flex: 1 1 0; min-height: 0; container-type: size`、`.pizza-dough` は `min(var(--pizza-cap-compact), 100cqh)` で決まる。
   - iPhone スタンドアロン PWA（`390×844`, inset 62/34）は有効高さ 748px あり、`stageContentH = 321px >= 290px` でキャップに到達していたため PR #1031 で注文と一致した。
   - 一方、Android ブラウザ表示では `100dvh` が 640〜700px 帯に縮み、`100cqh < --pizza-cap-compact` となってステージ残余高さが直接ピザ径になる。
2. **`max-height: 700px` 帯でメニュー開発のステージが注文よりちょうど `42px` 短い**
   - メニュー開発（`.game-screen--menu-development`）は `src/screens/GameScreen.tsx` で `const familyAbove = dockReserve.familyRow;` としており、可視高さにかかわらず常にファミリー絞り込み専用行（`--family-h: 42px`）をトレイ上に予約するため、`.prepare-dock` が **`184px`** 固定（`6 + 2×48 + 6 + 34 + 42`）になっていた。
   - さらに `@media (max-height: 700px)` では注文側のみヘッダー（78→70px）とドック（132→126px）が計 14px 縮み `header + dock = 196px` になる一方、メニュー開発側は `54 + 184 = 238px` のまま変わらないため、ステージ差が **28px → 42px** に拡大していた。
   - その結果、`360×640` で注文 255px（70.8%）に対しメニュー開発 213px（59.2%、**-11.6pt**）、`412×660` で 275px（66.7%）に対し 233px（56.6%、**-10.1pt**）と、#1030 修正前と同規模の差が残っていた。
3. **フォントメトリクス差は主因ではないことを確認**
   - `360×740` でデフォルト・`Noto Sans CJK JP + Roboto` 強制・`html { font-size: 120% }` を比較した結果、いずれも `doughW: 273.6px / header: 54px / dock: 184px / stage: 321px` で **0.0px 差**（ドック予約とヘッダー枠が固定 px ベースのため）。

---

## 2. 修正内容

### `src/screens/GameScreen.tsx`
- メニュー開発（`menuDevTarget !== null`）かつ `PREPARE` フェーズ・`dockReserve.familyRow` が有効な場合に、`src/logic/prepareDock.ts` の既存の **`familyRowFits()`**（`SHORT_HEIGHT_QUERY = "(max-height: 700px)"` および `.pizza-stage--compact` の実測 `contentHeight` vs `--pizza-cap-compact`、2px ヒステリシス付き）を `useLayoutEffect` + `ResizeObserver` + `matchMedia` で評価する。
  - **iPhone スタンドアロン（`390×844` + inset）や通常の高さ（`360×800`・`360×740`・`412×732`）**: ステージに余裕があるため従来どおり **トレイ上段（`familyPlacement="above"`）を維持**（変化 0px）。
  - **短い可視高さ（`<= 700px` やアドレスバー・エッジツーエッジ inset でステージがキャップを下回る条件）**: 既存の **`familyPlacement="inline"`**（ページャと同一行 `.ingredient-page-nav--with-family`）に切り替え、**42px（`--family-h`）を回収**。
  - レガシー進行（`menuDevTarget === null`、上部に `MenuDevTargetCard` がない画面）は従来どおり変更なし。

### `src/App.css`
- `.ingredient-panel:has(> .tray-family-row) .ingredient-tray` を `.ingredient-panel:has(> .tray-family-row, > .ingredient-page-nav--with-family) .ingredient-tray` に拡張し、インライン配置時でも 1〜3 種のみの系統へ絞り込んだ際に 2 行分の高さが縮まない（Issue #447）ようにした。

### テスト
- `src/screens/GameScreen.menuDevShortHeight.test.tsx`: `SHORT_HEIGHT_QUERY` での上段／インライン切り替えおよび動的変化のユニットテスト（3 件）を追加。
- `src/logic/prepareDock.test.ts`: インライン配置を含む 2 行トレイ高さ安定化 CSS セレクタの回帰アサーションを追加。
- `e2e/issue-1030-cooking-board.spec.ts`: Android 短画面（`360×640`・`360×680`・`412×660`）および Safari（`390×664`）・通常画面（`360×740`・`360×800`・`390×844` + inset）で注文とのボード径一致（±2pt 以内、実測 0.0pt）と動的リサイズ切替・スクロール 0 を検証する E2E を追加。
- `e2e/cooking-tray-family-row-stable.spec.ts`: 短画面インライン配置で 1 ページ系統選択時にアイドルページャが `display: none`（OD-FAMILY-UX-1）になるケースで、ユーティリティ行（`.ingredient-page-nav`）自身の縦位置不動を計測するよう調整。

---

## 3. 修正前後の実測比較（Playwright Chromium・PREPARE 全4工程）

| 条件（想定環境） | 注文（径 / 画面幅比） | 開発 Before | 開発 After | After vs 注文 | 開発配置（After） | Overflow |
|---|---:|---:|---:|---:|---|---:|
| `390×844` inset 62/34（iPhone スタンドアロン） | 290.0px (74.4%) | 290.0px (74.4%) | **290.0px (74.4%)** | **0.0pt（無変化）** | 上段 (`above`, dock 184) | 0 |
| `390×844` inset 47/34（iPhone スタンドアロン） | 290.0px (74.4%) | 290.0px (74.4%) | **290.0px (74.4%)** | **0.0pt（無変化）** | 上段 (`above`, dock 184) | 0 |
| `390×664`（iPhone Safari バー表示） | 279.0px (71.5%) | 237.0px (60.8%) | **279.0px (71.5%)** | **0.0pt (+42px)** | インライン (`inline`, dock 142) | 0 |
| `360×800`（Android 全画面） | 273.6px (76.0%) | 273.6px (76.0%) | **273.6px (76.0%)** | **0.0pt（無変化）** | 上段 (`above`, dock 184) | 0 |
| `360×740`（Android 軽めバー） | 273.6px (76.0%) | 273.6px (76.0%) | **273.6px (76.0%)** | **0.0pt（無変化）** | 上段 (`above`, dock 184) | 0 |
| `360×700`（`max-height:700px` 境界） | 273.6px (76.0%) | 273.0px (75.8%) | **273.6px (76.0%)** | **0.0pt (+0.6px)** | インライン (`inline`, dock 142) | 0 |
| `360×680`（Android Chrome バー表示） | 273.6px (76.0%) | 253.0px (70.3%) | **273.6px (76.0%)** | **0.0pt (+20.6px)** | インライン (`inline`, dock 142) | 0 |
| `360×640`（Android Chrome バー＋ナビ） | 255.0px (70.8%) | 213.0px (59.2%) | **255.0px (70.8%)** | **0.0pt (+42px)** | インライン (`inline`, dock 142) | 0 |
| `360×600`（LINE 等 WebView） | 215.0px (59.7%) | 173.0px (48.1%) | **215.0px (59.7%)** | **0.0pt (+42px)** | インライン (`inline`, dock 142) | 0 |
| `412×732`（Pixel/Galaxy 軽めバー） | 290.0px (70.4%) | 290.0px (70.4%) | **290.0px (70.4%)** | **0.0pt（無変化）** | 上段 (`above`, dock 184) | 0 |
| `412×700`（Pixel/Galaxy バー表示） | 290.0px (70.4%) | 273.0px (66.3%) | **290.0px (70.4%)** | **0.0pt (+17px)** | インライン (`inline`, dock 142) | 0 |
| `412×660`（Pixel/Galaxy バー＋下部バー） | 275.0px (66.7%) | 233.0px (56.6%) | **275.0px (66.7%)** | **0.0pt (+42px)** | インライン (`inline`, dock 142) | 0 |

※ `BAKE` は全条件で注文・開発とも完全一致（差 0.0pt）。
※ `POST_BAKE`（仕上げ）は 2 行トレイ＋ページャ（142px）を保持する構造上、`360×640` で 265.1px（73.6%、PREPARE の 255px より大きい）となる（カット工程はトレイなしのため 328px）。

---

## 4. 自動テスト結果

- `npm run lint`: **PASS**（0 errors、既存 warnings 25 件のまま増加なし）
- `npm run build` (`tsc -b && vite build`): **PASS**
- Vitest（関連 5 ファイル・85 件）:
  - `src/logic/prepareDock.test.ts` (29)
  - `src/screens/GameScreen.menuDevShortHeight.test.tsx` (3)
  - `src/components/IngredientTray.familyFilter.test.tsx` (14)
  - `src/screens/GameScreen.finish.test.tsx` (24)
  - `src/screens/GameScreen.makingStepNav.test.tsx` (15)
  - **85/85 PASS**
- Playwright Chromium E2E:
  - `e2e/issue-1030-cooking-board.spec.ts`（#1030 + #1053、`iphone-390x844` / `iphone-360x800`）: **4/4 PASS**
  - `e2e/cooking-tray-family-row-stable.spec.ts`（`iphone-390x844` / `iphone-360x800`）: **16/16 PASS**（幅ガード分 16 skip）
  - `e2e/cooking-screen-sideways.spec.ts`（`iphone-390x844` / `iphone-360x800`）: **8/8 PASS**
  - `e2e/menu-dev-target-967.spec.ts`（`iphone-390x844` / `iphone-360x800`）: **8/8 PASS**
  - `e2e/family-layout-contract.spec.ts`（`layout-chromium` 7 プロファイル）: **1/1 PASS**
- Playwright WebKit E2E:
  - `e2e/issue-1030-cooking-board.spec.ts`（`webkit-390x844` / `webkit-360x800`）: **4/4 PASS**（`360×640` 255px / `360×680` 273.6px / `390×664` 279px / `412×660` 275px / `390×844` 290px すべて注文側と 0.0pt 差・overflow 0）

---

## 5. Before / After スクリーンショット

保存先: `docs/reports/screenshots/issue-1053/`

- 並置比較:
  - `compare-360x640-dough-before-after.png`（Android `360×640` 生地工程：213px → 255px）
  - `compare-360x640-topping-before-after.png`（Android `360×640` 具材工程：上段 213px → インライン 255px）
  - `compare-412x660-dough-before-after.png`（Android `412×660` 生地工程：233px → 275px）
  - `compare-390x844-iphone-before-after.png`（iPhone `390×844` + inset 具材工程：290px・上段配置のまま完全一致）
- 個別キャプチャ: `before/`・`after/` 配下に `390x844-iphone` / `360x800-android-full` / `360x680-android-bar` / `360x640-android-bar` / `412x660-android-bar` の `order-dough.png`・`dev-dough.png`・`dev-topping.png` を保存。

---

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `issue1053-390x844-iphone-after.webm` | 390×844（inset 62/34） | 46.64s | 2.74 MB | PASS |
| `issue1053-360x640-android-bar-after.webm` | 360×640（Android バー表示相当） | 38.68s | 2.30 MB | PASS |

- Codec: VP9 (`libvpx-vp9`, `yuv420p`, 25fps) — Playwright 同梱 ffmpeg に H.264 エンコーダがないため WebM 形式で保存（HV Policy §5 準拠）
- Download: セッション内直接提出（リポジトリには未 commit。gitignore 済み `artifacts/review/` およびセッション成果物ディレクトリに配置）

Video Verification: PASS（ファイル存在・サイズ > 0・ffmpeg コンテナ検証 `exit=0` および duration / resolution / codec 確認済み）

この動画で確認できること:
- `390×844`（iPhone スタンドアロン相当）: ホーム → メニュー開発 → 生地〜ソース〜チーズ〜具材（上段ファミリー行＋ページャ）〜焼く〜仕上げ〜結果まで、ピザサイズ（290px）・1 画面完結・操作感にデグレがないこと
- `360×640`（Android Chrome アドレスバー表示相当）: 生地〜具材工程でピザボードが注文側と同等の 255px（70.8%）に拡大され、具材工程ではインライン配置のファミリー絞り込み（肉系 → 野菜・きのこ系 → すべて）とページ送りがトレイ高さやピザサイズを揺らさず動作し、焼く〜仕上げ〜結果まで 1 画面に収まること

---

## 6. 未完了タスク・次の手順

- GitHub Actions CI（build / lint / unit / layout-chromium / WebKit 390×844・360×800）および Codex レビューの確認
- Owner による実機 Android / iPhone 確認およびマージ判断
