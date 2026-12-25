# Issue #1134（49スライス目）Hint 系統行の系統絵文字 現行 main 再確認結果

- **対象 Issue**: #1134（UIアイコン（絵文字）を専用アイコンへ置き換える）
- **関連 PR**: #1369（47スライス目・マージ済み）、#1371（48スライス目・Draft オープン中）
- **確認基準コミット**: `main` `e28df52`
- **結論**: **コード変更なし（置換対象の系統絵文字が画面上に存在しないため、根拠の記録のみで完了）**

## 1. 確認結果の要約

47スライス目（PR #1369）の「残り」欄に挙げられていた「Hint の系統行（`hint5Ladder` の `lineJa`）」について、現行 `main`（`e28df52`）のコードベース全体を再確認した。48スライス目（PR #1371）の記載どおり、**どの画面にも Hint 系統行の系統絵文字（`🥩🌊🥬🪴🧂🍇✨`）は描画されていない**。

## 2. コード上の根拠

| 箇所 | 状態 | 詳細 |
|---|---|---|
| `src/logic/discovery/hint5Ladder.ts`（L433-440, L493-521） | **画面未描画（テスト・golden 専用）** | `Hint5ClassView.lineJa`（例: `"🥩 肉系"`）および `hint5Presentation()` は、Phase 5 PR-3 での Hint 5.0 段階購入 UI 撤去以降、どの画面コンポーネントからも呼ばれていない。参照元は unit テストおよび `src/logic/discovery/__golden__/hint5.production25.json` のみ。 |
| `src/state/discoveryHint.ts`（L231-246） | **絵文字なしラベルのみ返却** | 実画面向けの `ResearchEntryView.classLinesJa` は `hint5ClassView(family).labelJa`（`"肉系"` 等、絵文字なし）を返している（L198 の JSDoc コメントに旧表記 `「🥩 肉系」` が残っているのみ）。 |
| `src/components/HintSheet.tsx`（L163-169） | **置換済み（`<UiIcon name="triangle" />`）** | `src/screens/GameScreen.tsx`（L1618）経由で受け取った `classLinesJa` を、`<UiIcon name="triangle" size="text" />` ＋ `{item.textJa}` として描画している（19スライス目 PR #1325 で専用 SVG 化済み）。系統絵文字は描画されない。 |
| `src/components/DexOverlay.tsx`（L137-144） | **置換済み（`<UiIcon name="triangle" />`）** | 図鑑の研究カードでも `view.classLinesJa` を `<UiIcon name="triangle" size="text" />` ＋ `{line}` として描画している（19スライス目 PR #1325 で専用 SVG 化済み）。系統絵文字は描画されない。 |
| `src/components/ShopHintBoard.tsx` | **系統絵文字なし** | 現行の研究ポイントヒントボードは `UiIcon` と `IngredientGlyph` のみ使用しており、系統行・系統絵文字は存在しない。 |
| `src/components/ResearchBoardPanel.tsx`（L75） | **48スライス目（PR #1371）で対応済み（未マージ）** | 現行 `main` 上で唯一残っている系統絵文字の描画箇所（`{c.symbol} {c.labelJa}`）だが、オープン中の PR #1371 で `FamilyMark`（系統 UiIcon SVG）へ置換済み。 |

## 3. 補足（Human Verification 方針）

- 本 PR は `docs/` のみの記録変更であり、UI・挙動・セーブデータ・テストの変更はない。
- `docs/decisions/TETO_HUMAN-VERIFICATION-POLICY.md` §2（`docs-only の変更` は原則不要）に基づき、Before/After スクリーンショットおよび HV 動画は対象外とした。
- もし今後「HintSheet / 図鑑の系統行（現在 `△ 肉系`）に系統 UiIcon SVG を追加表示する／`△` を系統 SVG に差し替える」場合は、絵文字置換ではなく UI 仕様変更として別途 Owner 判断のうえ実施する。
