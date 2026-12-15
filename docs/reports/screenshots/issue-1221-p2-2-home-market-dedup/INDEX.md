# Issue #1221 P2-2: ホームの市場の重複解消 — Before / After スクリーンショット（390×844・375×667）

Playwright WebKit による変更前後の比較（`main` `e91153c` vs 本ブランチ）。

## 390×844（Authority viewport）

| 状態 | Before（アクション枠＋下部タブに「市場」が 2 か所） | After（アクション枠は 1+2、「市場」は下部タブ 1 か所のみ） |
|---|---|---|
| 通常プレイ（メニュー開発済み） | `before-home-390x844.png`（scrollHeight 844/844、市場ボタン 2 個、2 段目 3 列 115px×64px） | `after-home-390x844.png`（scrollHeight 844/844、市場ボタン 1 個、2 段目 2 列 177px×64px） |
| 初回（新規セーブ） | `before-home-fresh-390x844.png` | `after-home-fresh-390x844.png` |

## 375×667（比較条件 viewport）

| 状態 | Before | After |
|---|---|---|
| 通常プレイ（メニュー開発済み） | `before-home-375x667.png`（scrollHeight 667/667、市場ボタン 2 個、2 段目 3 列 112px×52px） | `after-home-375x667.png`（scrollHeight 667/667、市場ボタン 1 個、2 段目 2 列 171px×52px） |
| 初回（新規セーブ） | `before-home-fresh-375x667.png` | `after-home-fresh-375x667.png` |
