# Result Report — Issue #1221 9件目（未着手 UI 小改善 3 件）

- Issue: #1221（画面見直し）
- Branch: `feat/issue-1221-item9-ui-polish`
- Scope: Issue #1221 の「直す順番の案」1〜8 件目（#1229, #1235, #1243, #1241, #1242, #1245, #1244, #1247）および進行中枠（#1223, #1220/#1222, #973）と非重複の未着手 UI 小改善 3 件

## 1. 変更内容

1. **ホーム昇格カードの絵文字を専用 SVG アイコンへ統一**（`src/components/UiIcon.tsx`, `src/components/IconText.tsx`, `src/screens/HomeScreen.tsx`, `src/App.css`）
   - `UiIcon` に未達チェックボックス用の `checkbox` SVG を追加し、`IconText` の変換表にも `\u{2610}` を登録。
   - `HomeRankUpPanel` の未達条件行 `☐` → `<UiIcon name="checkbox" size="text" />`、昇格ボタン `🏠` → `<UiIcon name="home" size="status" />`、未購入時の本編ボタン `🏪` → `<UiIcon name="shop" size="status" />` へ置き換え。
   - `.home-rank-up__row` / `.home-rank-up__box` / `.home-rank-up__button` の縦中央揃えを調整（行高・ボタン高は維持）。
2. **狭い幅の完了工程タブで工程名を維持**（`src/components/MakingStepTabs.tsx`, `src/App.css`）
   - 7 タブ等の狭い幅で `@container (max-width: 49px)` / `@container (max-width: 35px)` に入った完了タブが `.making-step-tab__text { display: none; }` により `✓` 単独になり、どの工程か分からなかった問題を解消。
   - 非表示にする代わりに、`✓`（9px）の下に短縮ラベル（9.5px）を 2 行積み表示し、タブ高さ（40px）と横幅・アクセシブル名（`aria-label`）・6 タブ以下の 1 行表示を維持。
3. **常連帳詳細シートの未メニュー入りレシピ「？」をタッチ環境で説明**（`src/screens/RegularsBookScreen.tsx`, `src/i18n/ja/regularsBook.ts`, `src/App.css`）
   - 未メニュー入りレシピが存在するとき、レシピ一覧の直下に `「？」はまだメニューに入っていないピザです` を常時表示。
   - 各レシピチップを `<button>`（`aria-pressed` 付き）化し、タップで `？：まだメニューにないピザ（メニュー開発で増えます）` またはメニュー入りピザ名を表示（再タップで解除）。`data-testid="regulars-book-recipe"` / `data-in-menu` 構造と 1 画面収まりを維持。

## 2. 非重複・互換性確認

- Issue #1221 の 1〜8 件目（#1229, #1235, #1243, #1241, #1242, #1245, #1244, #1247）および #1250 / #1236 の変更対象には未接触。
- セーブキー `teto-pizza-save-v1`・セーブスキーマ・スコア計算・評判・Pitz・レシピ／食材データ・公開 API は未変更。

## 3. 自動テスト結果

- `npm run lint`: PASS（0 errors、既存 warning のみ）
- `npm run build`（`tsc -b && vite build`）: PASS
- Vitest（関連 8 ファイル / 133 tests）: PASS
  - `UiIcon.test.tsx`, `HomeScreen.rankUp.test.tsx`, `MakingStepTabs.test.tsx`, `regularsBookUi.test.tsx`, `shopIcons1221.test.tsx`, `App.purchase.test.tsx`, `HomeScreen.regularsBook.test.tsx`, `GameScreen.makingStepNav.test.tsx`
- Playwright WebKit E2E（390×844 / 375×667 / 360×800）:
  - `e2e/issue-1221-item9-ui-polish.spec.ts`: PASS
  - `e2e/making-step-tabs-cs4a.spec.ts`（`webkit-390x844` / `webkit-360x800`）: PASS
  - `e2e/regulars-pr4.spec.ts`（`webkit-390x844` / `webkit-360x800`）: PASS

## 4. Before / After スクリーンショット（WebKit）

- 保存先: `docs/reports/screenshots/issue-1221-item9-ui-polish/`（一覧: `INDEX.md`）
- 撮影サイズ: **390×844** / **375×667**（計 22 枚: Before 10 枚 / After 12 枚）

## Human Verification Videos

| Video | Viewport | Duration | Size | Codec | Verification |
|---|---|---:|---:|---|---|
| `issue-1221-item9-ui-polish-390x844.webm` | 390×844 | 54.28s | 3.10 MiB (3,246,137 bytes) | VP9 (`libvpx-vp9`, yuv420p, 25 fps) | PASS |

- 備考（形式）: 本環境に導入済みの Playwright 同梱 ffmpeg（`n7.0.1-playwright-build-1013`）は `libvpx_vp9` / `webm` のみ有効で `libx264` / MP4 muxer を含まないため、`TETO_HUMAN-VERIFICATION-POLICY.md` §5 に従い WebM で出力し、ファイル存在・サイズ・メタデータ・終端フレームデコードを検証済み。
- Download: セッション内直接提出（リポジトリ未コミット・`artifacts/review/issue-1221-item9-ui-polish-390x844.webm`、`.gitignore` 対象）

Video Verification: PASS

### この動画で確認できる内容
- ホーム昇格カードの未達条件行（SVG チェックボックス）、昇格ボタン（SVG ホーム）、本編購入導線ボタン（SVG お店）の表示と 1 画面収まり
- 7 タブ構成の調理工程タブを生地→ソース→チーズ→具材→焼く→仕上げ→カットと進めた際に、完了タブが `✓` 単独にならず 2 行表示で工程名を確認できること
- 常連帳でフミさんの詳細シートを開いたときに「？」の説明文が初期表示され、「？」チップおよびマルゲリータをタップすると該当説明・ピザ名に切り替わり、1 画面に収まったまま閉じて戻れること
