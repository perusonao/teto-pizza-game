# Topping Visuals 2.0 — ブレックファストピザ（ベーコン）Before / After 証跡（Issue #824）

- 対象レシピ：`breakfast-pizza`（トマトソース 1 / モッツァレラ 2 / たまご 1 / ベーコン 3、ジャスト焼成 46–86・中央 66、3 本カット）
- Before：`main` `d474f82b`（PR #999 玉子対応済み・ベーコンは `🥓` 絵文字）
- After：本ブランチ（`bacon` を `placedVisuals/registry.ts` へ `BaconStrips` として登録）
- 環境：Playwright Chromium headless（DPR 2、390×844 および 360×800）

## 収録ファイル

| ファイル | 内容 |
|---|---|
| `closeup-390x844-before-vs-after.png` | 390×844 ピザ全体＆ベーコン拡大 Before / After 比較（配置直後・RESULT） |
| `board-390x844-before-vs-after.png` | 390×844 全画面 Before / After 比較 |
| `before-390x844-placed.png` / `after-390x844-placed.png` | 390×844 配置直後（トレイの `bacon-rashers` アイコン維持・ピザ上のみ `bacon-strips`） |
| `before-390x844-result.png` / `after-390x844-result.png` | 390×844 ジャスト焼成・3 本カット後 RESULT |
| `before-390x844-reference.png` / `after-390x844-reference.png` | 390×844 見本ポップオーバー（未変更・画素差分 0 px 確認） |
| `before-360x800-placed.png` / `after-360x800-placed.png` | 360×800 配置直後 |
| `before-360x800-result.png` / `after-360x800-result.png` | 360×800 ジャスト焼成・3 本カット後 RESULT |
