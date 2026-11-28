# メニュー開発の結果 CTA 修正

2026-11-29。起点は `main` の `e88f4a7`。

## 変更

共通の `ResultPanel` で、通常注文の「🧾 次の注文へ」を `freeCook` の結果から除外した。自由な試作とレシピを選んだ試作は、成立判定や一致したレシピにかかわらず `freeCook` を共有する。練習は既存の `practice` 判定で出し分け、ランチラッシュと特別注文はそれぞれの結果パネルを使う。

注文 CTA を描画する条件の1か所で対応した。ホーム、ヒント、再試作、レシピ選択は既存の表示条件と処理を使う。画像では CTA 1個分だけ下部の領域が詰まる。ボタンのスタイルと文言は既存の定義を使う。

## 検証

| 検証 | 結果 |
| --- | --- |
| 関連 Vitest | 24ファイル・350件 PASS。自由な試作とレシピ指定の試作の成功・失敗で CTA が出ず、通常注文は成功・失敗とも CTA から次に進めることを追加。修正前は試作の4件で再現し、修正後は全件通過 |
| 既存 Playwright | Chromium 390×844 で `shop-service-orders-2a.spec.ts` と `shop-practice-2b.spec.ts` の6件 PASS |
| ブラウザ実操作 | メニュー開発の一致成功・生焼け失敗、失敗結果からのヒント、通常注文の失敗結果から次の注文への遷移を確認 |
| ビルドと lint | `npm run build` PASS（バンドルサイズの警告）、`npm run lint` PASS（既存警告） |
| フル Vitest | GitHub Actions で判定 |

## 390×844 Before / After

同じセーブを用い、ローカル Chromium でメニュー開発から調理した。成功は共通アクション列を使う、既存メニューのマルゲリータに一致した試作。焼成位置と操作時間の違いにより、成功画像のテトのセリフと調理時間は撮影ごとに変わる。

| メニュー開発の結果 | Before | After |
| --- | --- | --- |
| 成功（レシピ一致） | [390×844 PNG](screenshots/menu-development-next-order/before/01-match-390x844.png) | [390×844 PNG](screenshots/menu-development-next-order/after/01-match-390x844.png) |
| 失敗（生焼け） | [390×844 PNG](screenshots/menu-development-next-order/before/02-failed-390x844.png) | [390×844 PNG](screenshots/menu-development-next-order/after/02-failed-390x844.png) |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | --- | --- | --- |
| `TETO_menu-development-next-order_HV_390x844.mp4`（H.264） | 390×844 | 64.44秒 | 1,279,028 B | PASS |

Download: セッション内の共有ブラウザー「メニュー開発の結果 CTA」にある MP4 ダウンロード。

Video Verification: PASS

- メニュー開発から調理し、レシピ一致の結果と生焼けの結果で、下部に再試作とレシピ選択が表示される。
- 生焼けの結果から「ヒントを見る」でヒントが開く。
- ホームから通常注文に入り、失敗結果に表示される「次の注文へ」で次の注文の導入画面が開く。

## 近接変更と承認

P1 は配色、P2 は統一語彙を扱う。P2 の `44646a7` と `ResultPanel.tsx` を三者比較し、今回の条件と「ピザ図鑑を見る」「お店へ」が両立することを確認した。マージ前に `main` が進んだ場合は rebase し、P2 反映後の語彙と関連テストを再確認する。 [P1 #928](https://github.com/perusonao/teto-pizza-game/pull/928) · [P2 #929](https://github.com/perusonao/teto-pizza-game/pull/929)

マージと共有 Preview 公開は Owner 承認待ち。
