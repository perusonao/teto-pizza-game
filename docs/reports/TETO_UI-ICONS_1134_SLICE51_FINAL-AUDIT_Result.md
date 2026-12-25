# Issue #1134（51スライス目）残存絵文字アイコン全数棚卸し結果

- **対象 Issue**: #1134（UIアイコン（絵文字）を専用アイコンへ置き換える）
- **関連 PR**: #1377（49スライス目・マージ済み）、#1379（50スライス目・マージ済み）
- **確認基準コミット**: `origin/main` `49d4f8f`
- **結論**: **コード変更なし（画面に描画される置換対象の絵文字 UI アイコンが残存しないため、棚卸し結果の記録のみで終了）**

## 1. 確認結果の要約

50スライス目（PR #1379）マージ後の現行 `main`（`49d4f8f`）に対し、`src/` 全体の TypeScript / TSX / CSS（`content` プロパティ含む）・`src/i18n/ja/`・`index.html` を再走査し、残存する絵文字・記号の描画経路を全件確認した。

結果として、**本番画面に生の絵文字として描画される UI アイコンは 0 件** であり、ユーザー向けの絵文字付き文言はすべて `<IconText>` 経由（専用 `UiIcon` SVG へ変換）または `<UiIcon>` 直接描画になっていることを確認した。

## 2. 残存している絵文字・記号の分類と対象外根拠

| 分類 | 箇所 | 状態・判断 |
|---|---|---|
| ユーザー向け文言の絵文字 | `src/i18n/ja/*.ts`, `src/components/ResearchPointsNote.tsx`, `src/components/ResultSummaryParts.tsx`, `src/components/anonymousLockHints.ts`, `src/components/weeklyRanking.ts`, `src/screens/GameScreen.tsx`（L1613） | **全件置換済み（描画先を確認）**。呼び出し先はすべて `<IconText>` 経由で専用 `UiIcon` SVG として描画される。 |
| `👀`（`hintCopy.nearMiss.close`） | `src/i18n/ja/hintCopy.ts`（L33） | **画面未描画**。`IconText` の変換表に未登録だが、本番の `resultNearMiss` はこの文言を返さず、テスト・シミュレータ専用の `legacyResultNearMiss` のみが参照する。 |
| 系統絵文字（`🥩 🌊 🥬 🪴 🧂 🍇 ✨`） | `src/data/familyDisplay.ts`（L26-32） | **画面置換済み／未描画**。市場カード（47スライス目 #1369）・研究ボード（48スライス目 #1371）は `FamilyMark`（`UiIcon` SVG）へ置換済み。Hint 系統行は未描画（49スライス目 #1377）。`FAMILY_DISPLAY.symbol` はデータ定義・テスト／golden 互換のため残存。 |
| 食材絵文字 | `src/data/ingredients.ts`, `src/data/lateCatalog.ts`, `src/data/staged/stagedPromotionCandidates.ts` | **Issue #1134 対象外**（食材アート／グリフの専用パイプライン）。 |
| 旧フォールバック分岐 `<details>` の `▾ / ▴` | `src/App.css`（L2268/2272, L2595/2599, L2675/2679, L2785/2789）＋ `src/components/ResultPanel.tsx`（L1889, L1967, L2019, L2054） | **未変更**。`ResultPanel` 末尾の旧フォールバック分岐にあり、通常プレイで到達する経路がない。 |
| 開発・Preview 専用パネルのテキスト記号 | `src/components/SauceMetricsPanel.tsx`（L113 `▴ / ▾`）、`src/devtools/IngredientsPanel.tsx`（L73/L76 `↑ / ↓`） | **未変更**。本番画面には表示されない開発用テキスト記号（なお同系統の絵文字 `🧪` / `⛔` / `⚠` は 40・44・45 スライス目で `UiIcon` 化済み）。 |
| 文章中・Canvas・SNS シェアの文字記号 | `★ ☆ ✓ ✗ ✕ → × ＋ − ○ ◎`（`scoring.ts`, `renderShareCard.ts`, `snsShare.ts`, `dinnerView.ts`, `roundNoticeCopy.ts`, `rankUpView.ts`, `ResultPanel.tsx` 等） | **Owner 判断待ち／対象外**。絵文字アイコンではなく文章中・データ表現の文字記号（Issue #1134 コメント項目 1）。 |

## 3. 補足（Human Verification 方針）

- 本 PR は `docs/` のみの記録変更であり、UI・挙動・セーブデータ・テストの変更はない。
- `docs/decisions/TETO_HUMAN-VERIFICATION-POLICY.md` §2（`docs-only の変更` は原則不要）に基づき、Before/After スクリーンショットおよび Human Verification 動画は対象外とした。
- 今後の扱いについて: 残存する「文章中の文字記号（`★ ☆ →` 等）」「開発専用パネルの `▴ / ▾`・`↑ / ↓`」を SVG 化するか、あるいは Issue #1134 をクローズするかは Owner 判断とする。
