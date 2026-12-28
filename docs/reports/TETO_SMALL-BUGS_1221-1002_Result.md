# 小さいバグ 3 件（#1221 ×2 / #1002）Result

基準: `origin/main` = `4eb5f4b`。3 件とも修正前に 390×844 の実ブラウザで再現した。Umbrella Issue は閉じない（Refs のみ）。

## 1. #1221 常連帳・枠の入れ替えから「戻る」するとホームまで飛ぶ

- 再現: 注文ボードから常連帳／メニュー枠の入れ替え、市場から仕入れ枠の入れ替えを開き、ブラウザの「戻る」を押すとホームに出た。
- 原因: これらのサブ画面は History に積まれていなかった。
- 修正: `NavSnapshot` に `sub`（`REGULARS_BOOK` / `MENU_SLOTS` / `SUPPLY_SLOTS`）を追加し、開くと 1 件積む。画面内の閉じるボタンではその 1 件を戻す。
- テスト: `src/App.subViewBack.test.tsx`（新規 7 件。修正前は 7 件とも失敗）。

## 2. #1221 「カートに入れてあります」が買った後・外した後も残る

- 再現: 注文ボードの「市場で買う」で開き、買う（またはカートから外す）と、案内が残った。
- 修正: `ShopScaleBody` の案内は、いまカートに入っている材料だけを名前に出す。
- テスト: `ShopScaleBody.test.tsx`（追加 2 件。修正前は 2 件とも失敗）。

## 3. #1002 読み込み確認の店ランクがホームと違う

- 再現: 読み込み確認は「350（匠）」、読み込み後のホームは「駆け出し」。
- 原因: 確認画面は評判からランクを計算し、ホームは保存されたランクを使う。
- 修正: `saveExport.ts` の要約は起動時と同じ `startupShopGrowth` を使う（使えないときは従来どおり評判から）。
- テスト: `saveExport.test.ts`（追加 4 件。起動時のランクと一致することを確認）。
- E2E の期待値変更: `save-m2-export-import.spec.ts` は「120（職人）」（直す前の、評判からのランク）を期待していた。このセーブの読み込み後のホームは「駆け出し」なので「120（駆け出し）」に直し、ホームも同じランクであることの検査を足した（CI の WebKit で検出）。

## 確認

- `npm ci`、`npm run lint`（エラーなし・警告のみ）、`npm run build`、`tsc -b` 成功。
- `npm test`: 945 files passed / 3 skipped、15592 tests passed / 19 skipped / 2 todo。
- E2E（`iphone-390x844`、order-board・issue-1038・regulars・shop-scale・book-label 系）: 50 件通過。ローカルは同梱 Chromium を使う一時設定で実行した（コミットしていない）。
- その後 #1403 / #1406 / #1408 / #1425 が `main` にマージされたので、このブランチに取り込んだ（競合なし）。取り込み後は `tsc -b`・lint・build と関連 906 件が通過。
- 取り込み前の確認: #1425（`App.tsx`・`ShopScaleBody.tsx` を共有）との試しマージ: 競合なし。マージ後の関連テスト 204 件と `tsc -b` 通過。#1403 / #1406 / #1408 とも競合なし。

## Screenshots

`docs/reports/screenshots/small-bugs-1221-1002/`（`before-*` / `after-*`、390×844）

| 件 | ファイル |
|---|---|
| 1 | `1a-book` → `1b-book-back`、`1c-menu-editor` → `1d-menu-editor-back`、`1e-supply-editor` → `1f-supply-editor-back` |
| 2 | `2a-market-in-cart` → `2b-market-after-buy` |
| 3 | `3a-import-summary` → `3b-home-after-import` |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `hv-small-bugs-390x844.mp4`（H.264） | 390×844 | 46.5 s | 1,331,522 B | PASS |

Download: <セッション内直接提出>

見るところ:
- 常連帳・メニュー枠・仕入れ枠から「戻る」と、ひとつ前の画面に戻る。
- 購入後、「カートに入れてあります」の案内が消える。
- 読み込み確認の店ランクが、読み込み後のホームと同じ「駆け出し」。

Video Verification: PASS（Claude がフレームを確認。iPhone 実機では未確認）
