# 小さい独立バグ3件（Refs #1221）Result

#1221（各画面の見栄え・1画面収まりの洗い出し）の範囲で、実ブラウザ（Chromium）で再現した3件。#1221 はまとめ Issue なので閉じない。

| # | 不具合 | 再現値（390×844 / 375×667 / 360×640） | 修正（`src/App.css` のみ） |
|---|---|---|---|
| 1 | メニュー開発カードの案内文が数文字で切れる（「ヒント」…） | 191px の文が 110 / 98 / 83px しか出ない | 研究ポイントの行に収まらない時は次の行に回し、素の文字にする |
| 2 | 生地の「ヒント」が2行で打ち切られ、うすくなった所の直し方が読めない | 本文 45px に対し表示 30px（3サイズ共通） | 行数の上限を 2 → 3 |
| 3 | ホームに通知カードがあると、研究ヒントや下段のボタンがタブバーに隠れる | 32 / 59 / 79px はみ出す | 通知がある時はヒーロー画像が先に縮む |

## 修正中に見つけて直した副作用

1 の初版はカードが 21px 高くなり、390×844 でも「炙る」ボタンが中央から右下の隅へ移った（帯の位置はステージ 420px 以上が条件）。
`e2e/cooking-sear-pill-position.spec.ts` の失敗で気づき、増分を約4px（ステージ 425 → 421px）に抑えた。

## テスト

- 追加: `e2e/issue-1221-clipped-guidance.spec.ts`（3件×3サイズ。修正前 9件失敗、修正後 9件成功）
- `npm ci`、`npm run lint`（error 0）、`npm run build` 成功
- `npm test`: 15591 passed / 1 failed。失敗は `cutCountParity.test.ts` の 5 秒タイムアウト（E2E を同時に実行中）で、単独では 8/8 成功
- 関連 E2E（Chromium）: 171 passed / 12 skipped / 2 failed
- 失敗の2件は `cooking-sear-pill-position` の 360×800・390×830。**main の CSS でも同じ値で失敗する**。このテストは CI（WebKit）では skip されるため気づかれていない。本件では扱わない

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| small-bugs-1221-layout.mp4（H.264） | 390×844 | 31.0s | 710KB | PASS |

Download: セッション内直接提出

Video Verification: PASS

確認する点: (1) メニュー開発の案内文が全文読める (2) 「ヒント」を押した説明が最後の「寄せられるよ！」まで出る
(3) 通知カードがあるホームで研究ヒントまで1画面に収まる。

スクリーンショット: `docs/reports/screenshots/small-bugs-1221-layout/`（before = main、after = 本ブランチ、3サイズ）。実機（iPhone Safari）と WebKit の手元確認は未実施。
