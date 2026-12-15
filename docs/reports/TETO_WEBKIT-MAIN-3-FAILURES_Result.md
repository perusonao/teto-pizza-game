# main の WebKit e2e 決定的失敗 3 種の修正 — Result Report

対象: PR #1232 の `webkit` シャード失敗ログ、PR #1235 のコメント（main でも同じ失敗が出ている）。CI の e2e は WebKit だけなので「WebKit で失敗」と見えていたが、3 種とも WebKit 固有ではなく、ローカルの Chromium でも再現した。

| # | 失敗 | 原因 | 修正 |
|---|---|---|---|
| 1 | `cooking-prep.spec.ts` の牛肉 fill が `null`（139 / 314 / 467 / 498 / 528 行、WebKit 2 viewport） | #1210（Cycle 50）で置き済みの牛肉が `BeefChunks`（`<path>` 3 切れ）に替わり、下ごしらえの色付け CSS（旧グリフの `<rect>` を指す）が当たらなくなった。**製品側も、炒めた牛肉が色づかない状態**だった。e2e の読み取りセレクタも旧 `rect` のまま | `CookingPrep.css` に `BeefChunks` 用の同じ対応（切り口=lean、厚み帯=lean2、輪郭=edge）を追加。焼きが進んだ（`data-beef-bake-state` が raw 以外）ときは、チャンク自身の焼き色に任せる。e2e は `[data-beef-chunk="back"] [data-beef-part="meat"]` を読む |
| 2 | `home-hero-stage-p4.spec.ts:83` 幅 330.9 < 382（390×844） | #1220 で HOME に「常連帳」の wide カードが増え、ディナーのカードと合わせて 86px × 2 が縦に積まれた。hero の余白が 256px → 約 209px に縮み、16:10 の画像が `height:100%` に合わせて幅 330px になった | `.home-screen--tabbed .home-menu__card--wide` の `min-height` を 86px → 56px（44px 以上のタップ領域は維持）。hero が上限（約 258px）まで戻り、画像は画面幅いっぱいになる |
| 3 | `lunch-rush-r8-restore.spec.ts` G-4 / G-5a: `timesMade` が 2 にならない | #1224 以降、ランチラッシュは**完成した**ピザだけ図鑑に登録する。テストのソースは 8 タップで、完成ゲートの下限を下回り「注文失敗（INSUFFICIENT_SAUCE）」になっていた | `SAUCE_TAPS` を 16 に（他の e2e と同じリング）。期待値は変えていない |

## 確認

- Chromium（`iphone-390x844` / `iphone-360x800`）: `cooking-prep.spec.ts` 25 件、`home-hero-stage-p4.spec.ts` + `home-one-screen-p5.spec.ts`、`lunch-rush-r8-restore.spec.ts` 5 件、`layout-contract.spec.ts` / `shop-dinner-3e.spec.ts` / `home-leave-confirm-939.spec.ts` がすべて PASS。修正前は 3 種とも同じ Chromium で再現した。
- Vitest（`PizzaStage.CookingPrep` / `placedVisuals` / `HomeScreen`）: 56 ファイル 402 件 PASS。
- **WebKit はこの環境では実行できていない**（ブラウザの取得先がネットワークで許可されていない）。WebKit での最終確認は CI の `WebKit Gate` に委ねる。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `home-390x844-after.mp4` | 390×844 | 7.2 s | 106 KB | PASS（Chromium） |
| `cooking-prep-prepared-beef-390x844-after.mp4` | 390×844 | 7.8 s | 228 KB | PASS（Chromium） |

Download: セッション内直接提出（repository には commit しない）。codec は H.264。

- HOME: 画面に収まり、屋台の画像が画面幅いっぱいで、ディナーと常連帳のカードが 2 枚とも見える。
- 下ごしらえ: 「炒める」で「ちょうどいい！」のあと、置いた牛肉が焼き色の濃い切り身に変わり、「炒め済み」が出る。

Screenshots: `docs/reports/screenshots/webkit-main-3-failures/`（`home-before/after.png`、`prepared-beef-before/after.png`）。
