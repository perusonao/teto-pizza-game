# Issue #1221 設定画面「保存の記録」の一覧 — Before / After Screenshots

撮影: **Playwright Chromium**（この作業環境は WebKit 不可）、deviceScaleFactor 2、設定タブを本文の最下部までスクロールした状態。
サイズ: ユーザー指定の **390×844** と **360×800**（375×667 は今回の指定外のため撮っていない）。

| Viewport | Before | After |
|---|---|---|
| 390×844 | `before-settings-diag-390x844.png` | `after-settings-diag-390x844.png` |
| 360×800 | `before-settings-diag-360x800.png` | `after-settings-diag-360x800.png` |

実測（`li` の計算値）: Before 16px・黒丸（`disc`）／After 12px・黒丸なし・行ごとに薄い区切り線。ページ全体の
`scrollHeight`／`scrollWidth` は Before / After とも画面と同じ（390×844 → 844/390、360×800 → 800/360）で、はみ出しなし。
