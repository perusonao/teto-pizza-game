# Issue #1221 P2-2（直す順番案 6 件目）— ホームの市場の重複解消（Result）

Refs #1221 #972

## 変更の概要

- **範囲**: Issue #1221 の「直す順番の案」6 件目（P2-2: ホームの市場の重複）のみ。
  - 1〜5 件目（P1-1 絵文字→SVG #1229、P1-2 常連帳ボタンの文字 #1235、P1-3 呼び名と 📖 の整理、P1-4 購入画面の 3 状態・1 画面 #1241、P2-1 ホーム通知・昇格チェック・常連帳・市場の 375×667 確認）および進行中案件（#1220/#1222 常連帳のホーム入口、#973 図鑑の全画面化、#1223 上級注文のはみ出し、#1236 通知タブ改称）とは重複させていません。
- **変更内容**:
  - `src/screens/HomeScreen.tsx`: アクション枠（`[data-testid="home-actions"]`）から重複していた「市場」ボタンを削除し、1+2 構成（1 段目フル幅「注文を受ける」、2 段目 2 列「メニュー開発」「ランチラッシュ」）にした。
  - `src/screens/HomeTabBar.tsx`: 下部タブの「市場」ボタンへ `data-testid="home-action-shop"` を移し、ホーム上の市場の入口を下部タブ 1 か所へ一本化（ホームから 1 タップ、他タブからの遷移も維持、既存 E2E・train-kit テンプレートのフック互換も維持）。
  - `src/App.css`: `.home-screen--tabbed .home-cta-row.home-cta-row--grid` を 3 列から 2 列へ変更（`onStartFreeCook` 未指定時は 1 列）。未使用となった `.home-action--shop` 規則を削除（`--teto-action-shop` トークンと市場ヘッダー配色は維持）。
- **保存・ロジック・文言**: 変更なし（`teto-pizza-save-v1`・スキーマ・スコア・評判・Pitz・i18n 辞書すべて未変更）。

## 自動テスト・ビルド検証

- **Vitest**: 関連 17 ファイル（235 tests）全 PASS。
  - 更新したテスト（旧 4 ボタン前提の期待値を 1+2・市場 1 か所へ更新）:
    - `src/screens/HomeScreen.ctaLayout.test.tsx`
    - `src/screens/HomeScreen.discovery.test.tsx`
    - `src/components/shopModelUi.phase2a.test.tsx`
    - `src/components/FreeCook.ui.test.tsx`
    - `src/App.homeTabBar.p5.test.tsx`
- **Lint / Build**: `npm run lint`（error 0）・`npm run build`（`tsc -b && vite build`）PASS。
- **Playwright WebKit E2E（390×844 / 360×800、新規 spec は 375×667 含む）**:
  - 新規 `e2e/home-market-dedup-1221.spec.ts`（390×844 / 375×667 / 360×800 全 PASS）
  - `e2e/home-one-screen-p5.spec.ts`（fresh / menu developed とも 390×844・360×800・390×750・390×664・360×640 全 PASS）
  - `e2e/issue-1038-home-tabs-modal-ux.spec.ts`（390×844・360×800・375×667 全 PASS）
  - `e2e/ui-color-foundation.spec.ts`（全 PASS）
  - `e2e/home-hero-stage-p4.spec.ts:131`（#966/#982 レイアウト契約・1+2 面積比 PASS）
  - **既存の観測（本変更起因ではないため期待値未変更）**: `e2e/home-hero-stage-p4.spec.ts:60`（`imgBox.width >= viewportWidth - 8` に対し `330.89`）は #1222 の常連帳カード追加に伴う `.home-hero` 高さ減少（`@container home-hero (min-aspect-ratio: 1.6)` 発火）が原因の既存 `main` 状態であり、本変更ではホーム縦高さ Δ0 のため手を入れていません。
- **Layout Contract（Chromium 全 7 プロファイル）**: `e2e/layout-contract.spec.ts` LC-4（HOME Dex 0 / Dex 1）・LC-5（Pizza Select / Shop）PASS。

## Screenshots（390×844・375×667 Before / After）

保存先: `docs/reports/screenshots/issue-1221-p2-2-home-market-dedup/`（比較一覧は同フォルダ `INDEX.md`）

- 390×844: `before-home-390x844.png` / `after-home-390x844.png`、`before-home-fresh-390x844.png` / `after-home-fresh-390x844.png`（scrollHeight 844/844、市場ボタン 2→1）
- 375×667: `before-home-375x667.png` / `after-home-375x667.png`、`before-home-fresh-375x667.png` / `after-home-fresh-375x667.png`（scrollHeight 667/667、市場ボタン 2→1）

## Human Verification Videos

| Video | Viewport | Duration | Size | Codec | Verification |
|---|---|---:|---:|---|---|
| `issue-1221-p2-2-home-market-dedup.mp4`（repo に含めずセッション内で直接提出） | 390×844 | 24.96 s | 462 KB（473,446 B） | H.264（MP4, yuv420p） | PASS |

- Download: セッション内成果物として `issue-1221-p2-2-home-market-dedup.mp4` を生成・検証済み（repo には commit していません）。リモート環境の制約により動画ファイル（MP4/WebM）のプロジェクト直接添付は非対応のため、会話成果物ディレクトリに保持しています。
- `ffprobe` 検証済み: `codec_name=h264`, `width=390`, `height=844`, `duration=24.960000`, `size=473446`
- この動画で確認できること:
  - 390×844 のホーム画面でアクション枠が 1+2（「注文を受ける」の下に「メニュー開発」「ランチラッシュ」）になり、重複していた「市場」ボタンが消えて下部タブの 1 か所だけになっていること
  - 下部タブの「市場」タップで市場画面へ 1 タップ遷移し、「食材庫」タブ切り替え・下部タブ「ホーム」での復帰が正常に動くこと
  - 残るホームの 3 アクション（「注文を受ける」→注文ボード、「メニュー開発」→調理画面、「ランチラッシュ」→ランチラッシュ画面）がいずれも正常に遷移しホームへ戻れること

Video Verification: PASS
