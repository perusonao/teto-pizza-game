# Topping Visuals 2.0 Cycle 53: アップルシナモンデザートピザ（`apple-cinnamon-dessert`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 52（#54 `pesto-noci-pizza`、PR #1225）の次を確認した。#55 `buffalo-chicken`（バッファローソース・モッツァレラ・ゴルゴンゾーラ・チキン）と #56 `speck-e-brie`（ブリー・生ハム・くるみ）は、ピザ上描画が未登録の食材が残っていない（`brie` は Fresh Audit 行 16 で問題なし、`walnut` は Cycle 52 で対応中）。次の **#57 `apple-cinnamon-dessert`** に、Fresh Audit 行 64 で *要観察*（P2 PR-T7）の `apple` が含まれるため選定した。レシピはりんご×2・シナモン×2・クリームチーズ×3・くるみ×2（NO_SAUCE、焼き 48〜88、カットなし）。open 中の topping-visuals PR は #1225（`walnut`）のみで、このサイクルは `apple` だけを扱うため食材は重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `apple`（りんご）×2 | 実問題 → 修正 | 選択アイコン `apple-dessert`（赤縁の小さなくさび＋中央の縦線＋種）が固定サイズ・0° 固定でそのまま流用され、ピザ上では「赤い盾／ギターピック」に見えた。焼成変化もなし。薄切りりんごの三日月 2 枚重ね（`AppleSlices`・30%・±180°・焼成 4 段階）へ刷新 |
| `cinnamon`（シナモン）×2 | 変更なし | Fresh Audit 行 61（*要観察*、PR-T6）。粉の散布化は別サイクル |
| `cream-cheese` / `walnut` | 変更なし | `cream-cheese` は Cycle 25 既対応。`walnut` は #1225 で対応中 |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-apple-cinnamon.spec.ts`: 図鑑 → 練習 → アップルシナモンデザートピザ見本ダイアログ開閉 → 生地 → チーズ（クリームチーズ 3 個）→ 具材（りんご `(50, 22)` / `(50, 78)`、シナモン、くるみ）→ 58〜78 の範囲で焼成 → RESULT。Before は変更前の `main`（`8f24e64`）で同一手順により撮影（新描画に依存する assertion のみ除外）。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/reference-iphone-390x844.png` | `before/reference-iphone-360x800.png` / `after/reference-iphone-360x800.png` |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-390x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- **りんご（`AppleSlices`）**: 小さな赤いくさび 1 個を廃止し、外弧に細い赤い皮の帯・淡いクリーム色の果肉・細い繊維線 3 本・内縁の小さな芯のくぼみ（種なし）を持つ三日月スライス 2 枚が重なった形で描く。生地径の 30%（30 cm ピザ換算で弧の幅 約 4.5 cm）、±180° 決定論的回転（`--apple-rotation`、`stablePieceRotation`）。4 段階 `bakeHeat`（`raw` → `warming` → `roasted` → `charred`）で、果肉がクリーム → 半透明の金色 → キャラメル、`roasted` 以降に焼き色スポットが現れ、`charred` では皮が黒ずむ。焼成で少し縮む。
- **変わらないもの**: トレイのチップ・ショップ・図鑑の `apple-dessert`（`ingredients.ts` / `IngredientGlyph.tsx` / `App.css` 非変更、E2E でチップに placed 描画が混入しないことを確認）、シナモン・クリームチーズ・くるみ、レシピ、採点、保存形式（`teto-pizza-save-v1`）。両幅とも横はみ出しなし。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle53-apple-cinnamon-hv-390x844.mp4` | 390×844 | 17.16s | 226,698 bytes | PASS |

- Codec: H.264 (`yuv420p`, `faststart`), 25 fps, `ffprobe` 検証 PASS。Playwright 標準録画は本環境で出力されないため、約 120ms 間隔のフレーム撮影を `ffmpeg` で MP4 化した（コマ送り気味。滑らかなジェスチャー確認が必要なら実機 HV で補う）
- Download: セッション内直接提出（リポジトリ非コミット）

Video Verification: PASS

確認ポイント：
- 見本ダイアログ・右上サムネイルで、りんごが赤い皮付きの薄切り三日月として描かれ、赤い盾状のくさびが解消されていること
- トレイのチップは既存の `apple-dessert` 選択アイコンを維持していること（選択アイコンとピザ上表現の責務分離）
- りんご 2 枚が異なる向きで置かれ、クリームチーズ・シナモン・くるみと区別できること
- 焼成後の RESULT 画面で、果肉が金色〜キャラメルに変わり焼き色スポットが加わること
