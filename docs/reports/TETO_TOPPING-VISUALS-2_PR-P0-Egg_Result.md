# Topping Visuals 2.0 — PR-P0-Egg Result（玉子の配置後ビジュアル pilot、Issue #824）

状態: **実装済み・ローカル検証済み。** Draft。merge・Draft 解除・Production ON・共有 Preview 更新は未承認。
基準 main `2751aa5d`（PR #874 マージ後）。設計: `TETO_TOPPING-VISUALS-2_Fresh-Audit.md` §3「玉子（`egg`）の改善設計案（`PR-P0-Egg`）」の第 1 段階（`PizzaStage.tsx` 無変更）。

## 1. 変更

| 区分 | ファイル | 内容 |
|---|---|---|
| 新規 | `src/components/placedVisuals/EggSunnySideUp.tsx` | 配置専用 SVG。目玉焼き 1 個：非対称で波打つ白身 1 枚（外周の帯＋薄い焼き縁）＋オフセットした丸い黄身 1 個（縁・本体・艶）。64×64・1em・aria-hidden・`id`/gradient/`defs`/url なし、PROVISIONAL |
| 新規 | `src/components/placedVisuals/eggSunnySideUpData.ts` | 形・色のデータ（白身の輪郭は複数の倍音の波をなめらかな閉曲線にしたもの。モジュール読み込み時に 1 回だけ計算、乱数なし） |
| 変更 | `src/components/placedVisuals/registry.ts` | `egg` を登録（`parmigiano` に追加） |
| 新規テスト | `placedVisuals/EggSunnySideUp.test.tsx`、`e2e/topping-visuals-egg.spec.ts` | §3 |
| テスト追従（新行のみ） | `IngredientPieceVisual.test.tsx`、`IngredientPieceVisual.architecture.test.ts`、`IngredientGlyph.test.tsx` | §4 |

**色**（設計案どおり）: 黄身 本体 `#ffb300`／縁 `#e68a00`／輪郭 `#9e5200`／艶 `#fff3c4`。白身 本体 `#fafcff`（青み寄り）／外周の帯 `#e8eef7`／焼き縁 `#d8c29d`（線幅 1.8、64 単位中）。

**変更していない**: 選択アイコン（トレイ chip・ドラッグ・在庫・Dex・Shop は従来どおり絵文字 🥚）、`ingredients.ts`（`egg` に `pieceVisual`/`iconVisual` なし・`emoji` 不変）、`IngredientPieceVisual.tsx`、`IngredientGlyph.tsx`、`PizzaStage.tsx`、`App.css`、`toppingSizeClass`、`bakeVisual.ts`、採点・保存形式・レシピ／材料データ、golden。焼成表現は既存の topping wrapper（`.ingredient-piece-visual__emoji`）の `toppingPieceStyle` filter をそのまま利用。見本表示（`ReferencePreview` / `ReferenceThumbnail` / `PizzaThumbnail`）は `surface="selection"` または `IngredientGlyph` 直呼びのため **従来の 🥚 のまま**（`PR-R1` の範囲）。

## 2. 見た目（ビスマルク、Chromium DPR 2）
`docs/reports/screenshots/topping-visuals-2/pr-p0-egg/`（`INDEX.md` 参照）。before = main `2751aa5d`、after = 本ブランチ。同じ操作（トマトソース → モッツァレラ 3 → たまご 1 を中央 → ジャスト焼成 → カット 3 本 → RESULT）。

- 配置直後: 殻付き卵 → 白身が波打つ目玉焼き 1 個。黄身は橙黄で縁が濃く、白身は青み寄りの白で生地・ソースの上で輪郭が読める。
- RESULT（ジャスト焼成）: 約 24 CSS px（390×844）でも黄身の円が判別でき、溶けたモッツァレラの暖色クリームとは色相で分かれる。
- **正直な所見**: このテストの配置では卵が中央にあり、カットの 3 本線が交わる点が黄身の真上に重なる（実プレイでも中央に置けば同じ）。また RESULT の `0.75×` 縮小は変えていないため、卵はモッツァレラの溶け溜まりより小さいまま（監査 §3-3 の大きさの問題は本 PR の範囲外、`PizzaStage.tsx` 無変更の第 1 段階のため）。実機 iPhone Safari での見え方は Owner の HV 判断。
- 不変の確認（before/after の画素比較）: 見本ポップオーバーは両 viewport で差分 0 px、トレイ（画面下部）も両 viewport で差分 0 px。`1-tray` の差分はピザ上のモッツァレラ（着地アニメの時刻差）のみ。
- Human Verification 動画: `teto-pr-p0-egg_bismarck_390x844.mp4`（390×844・H.264・35.5 秒・712 KB、セッション内で直接提出、repository には commit しない）。生地 → ソース → モッツァレラ 3 → 見本ポップオーバー開閉 → たまご配置 → 焼成 → カット → RESULT を 1〜3 秒ずつ保持。Video Verification: PASS（ffprobe で codec・解像度・長さを確認、各工程のフレームを目視確認）。

## 3. テスト（ローカル）
| 区分 | 結果 |
|---|---|
| `tsc -b` | エラーなし |
| `npm run lint`（oxlint） | 新規警告 0（既存の警告 3 件は本 PR と無関係のファイル） |
| `npm run build` | 成功 |
| focused（placedVisuals・`IngredientPieceVisual`・architecture・`PizzaVisualPieces`・`IngredientGlyph`） | 6 files・290 tests passed |
| 全 Vitest | **757 files passed・3 skipped（760）／13,990 tests passed・20 skipped・2 todo、失敗 0** |
| E2E（Chromium、390×844・360×800） | 新規 `topping-visuals-egg` と既存 `topping-visuals-parmigiano`・`finished-pizza-visual-2.0` 計 14 passed。**WebKit はローカルに無く CI で確認** |

新規 SVG テスト（7 件）: 自己完結の 64×64 SVG／**白身 1 枚・黄身 1 個**（白身は単一の閉じた輪郭）／**白身が非対称で波打つ**（半径の最大/最小 ≥ 1.2、波の山谷 ≥ 6、左右非対称）／viewBox 内・黄身は白身の内側で中心からオフセット（≥ 3）・黄身の周囲に白身が見える・黄身の直径 ≥ 幅の 1/3／設計パレットの色・焼き縁の線幅 ≤ 2.5／**白身は青み寄り（B > R、色相 180〜260°）でモッツァレラのクリーム（`#fdf6e3`・`#fffdf5`・`#f3ead0`）と色相差 ≥ 120°、黄身は彩度 ≥ 0.9 の橙黄、黄身の輪郭と白身のコントラスト ≥ 4.5**／殻付き卵の絵文字ではない。

## 4. 既存テストの新行追従（期待値は緩めていない）
`egg` が registry に加わったことによる追従のみ。PR-1（parmigiano）の追従と同じ形。
- `IngredientPieceVisual.architecture.test.ts`: registry の固定値を `["parmigiano"]` → `["parmigiano", "egg"]`（`eggplant` 非登録の検証は維持＋明示追加）。
- `IngredientPieceVisual.test.tsx`: 「登録なしの食材は両 surface で同一」の対象から `egg` を外し（登録済みになったため）、egg 専用のテスト 4 件を追加（placed は SVG・wrapper の filter 維持／selection は従来 markup と文字列一致／catalogue に `pieceVisual`/`iconVisual` なし・`emoji` 不変／PizzaStage 上で SVG）。
- `IngredientGlyph.test.tsx`: 「非チーズの pizza piece は絵文字」の一般テストから `placedVisualIds()` を除外し、除外した食材は別テストで selection＝絵文字・placed＝wrapper 内 SVG を検証。編集前に #824・#780・#815 の 2026-11-20 以降のコメントと open PR を確認し、このファイルや `egg` に関する live claim・重複 PR はなかった。

## 5. 残り
実機 iPhone Safari HV（Owner）、WebKit CI、独立レビュー、PR 専用 Preview（Owner の別承認）。第 2 段階（`--bake-heat` で配置直後の半透明白身 → 焼成後の不透明白身＋焼き縁）、RESULT の大きさの釣り合い、見本表示の同期（`PR-R1`）は別 Gate。
