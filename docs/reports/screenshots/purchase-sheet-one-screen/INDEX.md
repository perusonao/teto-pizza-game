# 購入画面の 1 画面の方針（Issue #1221 P1・4 件目）— Before / After

`main` `2ffb974`（Before）と本 PR（After）。同じ手順（`e2e/purchase-one-screen.spec.ts`: 職人の条件がそろったセーブ、`?purchasePreview=on` の模擬ストア、自動表示の購入画面）で撮影。Playwright Chromium、ローカル実行。WebKit は未実施。

| 画面 | Before | After |
| --- | --- | --- |
| 375×667 先頭 | `before-sheet-top-375x667.png`（価格・購入のみ。「購入を復元」「またあとで」は画面外） | `after-sheet-top-375x667.png`（価格・購入・復元・またあとでが常に見える） |
| 390×844 先頭 | `before-sheet-top-390x844.png` | `after-sheet-top-390x844.png` |
| 390×844 末尾 | `before-sheet-terms-390x844.png` | `after-sheet-terms-390x844.png` |
| 375×667 末尾 | （Before は 4 つのボタンが画面内に収まらず、E2E が失敗） | `after-sheet-terms-375x667.png` |
