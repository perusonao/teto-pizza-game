# Issue #1221 9件目（未着手小改善 3 件）Before / After スクリーンショット（WebKit）

- Viewport: **390×844** / **375×667**（Playwright WebKit）
- 対象（1〜8 件目と非重複）:
  1. ホーム昇格カード: 条件行 `☐` → `UiIcon("checkbox")`、昇格ボタン `🏠` → `UiIcon("home")`、本編購入導線ボタン `🏪` → `UiIcon("shop")`
  2. 調理工程タブ: 狭い幅（7 タブ相当）の完了タブが `✓` 単独になっていた問題 → `✓` の下に工程短縮名を 2 行積み表示（タブ高さ 40px 維持）
  3. 常連帳詳細シート: 未メニュー入りレシピ `？` が `title` 属性頼みだった問題 → タッチ環境でも読める常時注記＋タップでレシピ名／説明を表示

## 1. ホーム昇格カード（条件行・昇格ボタン・未購入ボタン）

| 状態・サイズ | Before | After |
|---|---|---|
| 条件行 390×844 | ![before-rows-390](before-home-rank-rows-390x844.png) | ![after-rows-390](after-home-rank-rows-390x844.png) |
| 条件行 375×667 | ![before-rows-375](before-home-rank-rows-375x667.png) | ![after-rows-375](after-home-rank-rows-375x667.png) |
| 昇格ボタン 390×844 | ![before-btn-390](before-home-rank-button-390x844.png) | ![after-btn-390](after-home-rank-button-390x844.png) |
| 昇格ボタン 375×667 | ![before-btn-375](before-home-rank-button-375x667.png) | ![after-btn-375](after-home-rank-button-375x667.png) |
| 本編ボタン 390×844 | ![before-purchase-390](before-home-rank-purchase-390x844.png) | ![after-purchase-390](after-home-rank-purchase-390x844.png) |
| 本編ボタン 375×667 | ![before-purchase-375](before-home-rank-purchase-375x667.png) | ![after-purchase-375](after-home-rank-purchase-375x667.png) |

## 2. 調理工程タブ（狭い幅・7 タブ構成の完了タブ）

| サイズ | Before（`✓` 単独） | After（`✓`＋工程名を 2 行表示） |
|---|---|---|
| 390×844 | ![before-tabs-390](before-making-tabs-narrow-390x844.png) | ![after-tabs-390](after-making-tabs-narrow-390x844.png) |
| 375×667 | ![before-tabs-375](before-making-tabs-narrow-375x667.png) | ![after-tabs-375](after-making-tabs-narrow-375x667.png) |

## 3. 常連帳 詳細シート（未メニュー入りレシピ `？` のタッチ説明）

| 状態・サイズ | Before | After（初期表示） | After（`？` タップ時） |
|---|---|---|---|
| 390×844 | ![before-reg-390](before-regulars-detail-390x844.png) | ![after-reg-390](after-regulars-detail-390x844.png) | ![after-reg-tap-390](after-regulars-detail-tapped-390x844.png) |
| 375×667 | ![before-reg-375](before-regulars-detail-375x667.png) | ![after-reg-375](after-regulars-detail-375x667.png) | ![after-reg-tap-375](after-regulars-detail-tapped-375x667.png) |
