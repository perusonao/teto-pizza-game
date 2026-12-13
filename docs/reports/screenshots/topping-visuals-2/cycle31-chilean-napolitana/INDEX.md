# Issue #824 Cycle 31 — チリアン・ナポリターナ (`chilean-napolitana`)

- 基点: `main` `8fe461e`（サイクル30 #1164 マージ後）。サイクル29（#1162 プッタネスカ）は別担当のため対象外・同ファイル非接触。
- レシピ構成（`src/data/recipes.ts` / `CHILEAN_NAPOLITANA_REFERENCE`、変更なし）: ソースなし（NO_SAUCE）、モッツァレラ ×2 `(50,24)` `(38,79)`、トマト ×3 `(73,36)` `(22,63)` `(58,79)`、オレガノ ×1 `(76,63)`、焼成 46–86、カットなし。
- 撮影: CI の WebKit（Playwright）、`390×844` と `360×800`。Before は main の描画のまま同じ手順（`e2e/topping-visuals-chilean-napolitana.spec.ts` の判定を soft にした一時ブランチ）、After はこのブランチ。焼成はジャスト付近。

## 食材ごとの判定

| 食材 | 最新 main の状態 | 判定 |
| --- | --- | --- |
| **`oregano`（オレガノ ×1）** | Cycle 8 の placed SVG（34%）。28 片を固定配置した 1 種類の絵で、**焼成で変化せず、配置ごとの回転もほぼない（±14°）**。最大片が約 6 単位（30 cm 換算で約 10 mm）と実物の砕いた乾燥オレガノより大きい | **刷新** |
| `fresh-tomato`（トマト ×3） | Cycle 24 の厚切りスライス（29%、180° 回転、焼成 4 段階） | 問題なし（非変更） |
| `mozzarella`（モッツァレラ ×2） | `CheesePoolCanvas`。配置時は小さな白玉、焼成後は有機的に溶け広がる（過去サイクルと同じ） | 問題なし（非変更。見本の楕円は従来どおり PR-R1 別 Gate） |

## オレガノの変更内容

- 砕いた乾燥オレガノのひとつまみ: 砕けた葉片・乾いて丸まった葉片・細片・粉状の粒・短い茎片の 52 片。中心が密で縁へ薄く散る配置（決定的な疑似乱数で毎回同じ絵）。
- 実物寸: 箱は従来どおり生地径の 34%（1 単位 ≈ 生地径の 0.53%、30 cm で約 1.6 mm）。最大片 4〜6 mm、細片約 3 mm、粒約 2 mm。乾燥オレガノ（rubbed / crushed）の流通規格 0.5〜3.5 mm に近づけ、ゲーム画面で読める下限として最大片だけ少し大きめ。
- 配置ごとの回転: `--oregano-rotation`（最大 180°）。見本（サムネイル・拡大）も同じ範囲で回転。
- 焼成 4 段階（`data-oregano-state`）: raw（灰緑・くすんだセージ）→ warmed（少し濃く、チーズの油で小さな艶）→ toasted（濃いオリーブ、砕片の縁が焦げ色）→ charred（焦げ茶〜黒）。焦がすまでは緑のまま。
- `data-ingredient-visual="oregano-scatter"` と 34% は維持（マリナーラ・ナポレターナ・カラブレーザの既存 E2E と整合）。選択アイコン（トレイ・在庫・ショップ・図鑑の `oregano-flakes` の山）は非変更。
- オレガノを使う他レシピ（マリナーラ、ナポレターナ、ブラジリアン・カラブレーザ、ラタトゥイユ等）でも同じ描画になる。

## スクリーンショット

| 画面 | 390×844 Before | 390×844 After | 360×800 Before | 360×800 After |
| --- | --- | --- | --- | --- |
| 見本（拡大） | [画像](before-390x844-reference.png) | [画像](after-390x844-reference.png) | [画像](before-360x800-reference.png) | [画像](after-360x800-reference.png) |
| 選択トレイ | [画像](before-390x844-select.png) | [画像](after-390x844-select.png) | [画像](before-360x800-select.png) | [画像](after-360x800-select.png) |
| 配置直後 | [画像](before-390x844-placed.png) | [画像](after-390x844-placed.png) | [画像](before-360x800-placed.png) | [画像](after-360x800-placed.png) |
| RESULT | [画像](before-390x844-result.png) | [画像](after-390x844-result.png) | [画像](before-360x800-result.png) | [画像](after-360x800-result.png) |

比較ボード（配置直後と RESULT の拡大）: [comparison-board-before-after.png](comparison-board-before-after.png)

## 参照

- レシピ構成の出典はリポジトリのレシピ定義（PIZZA DB `chilean-napolitana-pizzadb`: モッツァレラ・生トマト・オレガノ、チーズベース、ソースなし）。
- 乾燥オレガノの粒度: 業務用 rubbed oregano の規格書で 500–3500 µm（[Just Ingredients 10OR 規格書](https://trade.justingredients.co.uk/cdn/shop/files/10OR_1732119041.pdf)）。
- 実物写真は収録していない（再配布可能な画像を取得できなかったため）。`real-refs/SOURCES.md` はサイクル29（#1162）が編集中のため、衝突を避けてこの INDEX に記載した。

## 非変更範囲

選択アイコン（`ingredients.ts`、`IngredientGlyph.tsx`、`PizzaThumbnail`）、モッツァレラ・トマトの描画、採点・セーブ形式（`teto-pizza-save-v1`）・レシピ定義。人による確認動画（HV、390×844）はこの環境では撮影できない。
