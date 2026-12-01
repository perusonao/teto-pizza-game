# Issue #938 Result Report — 調理中の「ヒント」が押しても反応しない（修正）

- Issue: [#938](https://github.com/perusonao/teto-pizza-game/issues/938)
- 調査: [PR #943](https://github.com/perusonao/teto-pizza-game/pull/943)（`docs/reports/TETO_HINT-BUTTON_938_Result.md`、docs-only）
- Base: `main` `60903e2`（PR #937 生地2.0 マージ後）
- 方針（Owner 指示）: 押せるボタンは必ず何か起きる。起きない場面ではボタンを出さないか、押せないことが分かる見た目にする。見た目の変更はボタンの出し分け・無効化だけにする。

## 原因

注文調理と練習（`freeCook === false`）では、「ヒント」は `SHOW_HINT` で注文カードの文を `buildHintLine(..., true)` の詳細文に差し替える**だけ**です。別の UI は開きません。

dev サーバーの shop モード（本番の既定）で初回マルゲリータを操作し、注文カードの文を記録しました。

| 場面 | 押す前 | 押した後 | 画面の変化 |
|---|---|---|---|
| 生地（1回目） | 押してつぶして、外へなでて広げよう | まんなかを押してつぶし、中心から外へ…（2行で「…」） | 画面上部の 11.5px の文だけ |
| ソース・未塗布（1回目） | 指でなぞってトマトソースを塗ろう！ | ピザを指でなぞると、トマトソースが塗れるよ。… | 同上 |
| 生地・ソース（2回目以降） | 詳細文 | 詳細文 | **なし** |
| チーズ・具材・準備完了 | 通常文 | 通常文と同じ文 | **なし**（`missing` / `ready` に詳細文がない） |
| ソース・2つ目のソース待ち | `missing[...]` | 同じ文 | **なし** |
| FINISH・後乗せ材料がそろった後 | 仕上げはここまで！… | 同じ文 | **なし** |

1回目の押下で変わるのは、ボタンから最も遠い画面上部の小さな2行の文だけで、詳細文は末尾が「…」で切れます。2回目以降の押下や、詳細文が通常文と同じ工程では、画面は何も変わりません。Muse 検証の「押しても反応しない」はこの状態に当たります。

メニュー開発・レシピ発見（Free Cooking）は押下でヒントシートが開くため、この問題はありません。Dinner はもともとボタンを出しません。

## 修正内容

| ファイル | 変更 |
|---|---|
| `src/screens/GameScreen.tsx` | 注文カードの文の決め方を `orderCardHintText()` 1か所にまとめました（表示も判定もこれを使います）。新しい `hintButtonActive()` で、**押すと画面の文が変わる時だけ**「ヒント」を有効にし、それ以外は `disabled` にします。PREPARE バーと FINISH バーの両方の「ヒント」が対象です。 |
| `src/App.css` | `.prepare-bake-bar .secondary-button:disabled { opacity: 0.45 }`。↩（1つ戻す）の無効表示と同じ見た目です。追加した見た目の変更はこれだけです。 |

場面ごとの判定:

- **Free Cooking の PREPARE**: 常に有効です（シートが開く。従来どおり）。
- **注文・練習の PREPARE**: 詳細文を表示した場合の注文カードの文が今の文と違う時だけ有効です。1回押すと詳細文が出てボタンは無効表示になります。塗る・のせる・工程を進めるなどで reducer が通常文に戻すと、再び有効になります。正方形生地の文の置き換えと、生地2.0の文の置き換えも同じ関数で判定します。
- **FINISH**: `buildFinishHintLine` の通常文と詳細文で、同じ規則を適用します。
- **Dinner**: 変更なし（ボタンを出しません）。

非表示ではなく無効表示にしたのは、操作バーのボタン配置（↩ と同じく常に同じ位置に置く枠）を変えないためです。reducer・ヒント文言・Free Cooking のシートは変えていません。

## 回帰テスト

既存テストの削除・skip・緩和はしていません。

| テスト | 内容 |
|---|---|
| `src/screens/GameScreen.hintButton938.test.tsx`（Vitest、56件） | 本物の `gameReducer` で `GameScreen` を動かし、App と同じ経路で `SHOW_HINT` を dispatch します。生地・ソースでは押すと文が変わり、その後は無効表示になります。チーズ・具材では最初から無効表示です。Dinner にはボタンがありません。**不変条件**として、4レシピ（margherita / quattro-formaggi / grandma-pizza〈正方形・2ソース〉/ marinara）× 4工程 × 3つのピザ状態で「有効なら押すと文が変わり、その後は無効表示」「無効なら押しても文は変わらない」を確かめます。Free Cooking では押すとシートが開き、閉じた後も有効です。FINISH は後乗せ材料が足りない時は有効、そろった後は無効表示です。 |
| `e2e/hint-button-938.spec.ts`（Playwright） | 実ブラウザで shop モードの初回注文を、Issue の再現手順どおり生地 → ソース → チーズと進めます。 |

修正の効き目の確認: `disabled={!hintActive}` を一時的に外すと、新しい Vitest は **54 / 56 件が失敗**しました（通ったのは Dinner と Free Cooking の2件で、修正の影響を受けない場面です）。修正を戻すと全件パスしました。

## テスト結果（ローカル）

| 項目 | 結果 |
|---|---|
| `npx tsc -b` | PASS |
| `npm run lint` | PASS（エラー 0。warning は既存分だけ） |
| `npx vitest run src/screens/GameScreen.hintButton938.test.tsx` | 56 / 56 PASS |
| `npx vitest run`（全件） | 735 files / 13,736 tests PASS（20 skipped・2 todo は既存のもの。この実行は新テストファイル作成前に開始したため、新テスト56件は上の単体実行で確認） |
| `e2e/hint-button-938.spec.ts`（iphone-390x844 / iphone-360x800） | PASS |
| WebKit プロジェクト | このサンドボックスでは WebKit を起動できないため、CI（`e2e-webkit.yml`）で確認 |

## CI（PR #952、head `9433109`）

全 15 チェック success: classify / build / vitest shard 1–3 / Vitest Gate / webkit-390x844 shard 1–3 / webkit-360x800 shard 1–3 / WebKit Gate / layout-chromium / Layout Contract Gate。WebKit での `e2e/hint-button-938.spec.ts` もここで PASS しています。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `hint-button-938-hv-390x844.mp4` | 390×844 | 31.4 s | 428 KB | PASS |

Download: セッション内で直接提出（repository には commit しません）。codec は H.264（`ffprobe` で確認: h264 / 390×844 / 31.36 s / 438,136 bytes）。Playwright の WebM を ffmpeg で MP4 に変換しました。

Video Verification: PASS

この動画で確認できること:

- shop モードの初回注文（マルゲリータ）で生地工程に入る → 「ヒント」を押すと注文カードの文が詳細文に変わり、ボタンが薄くなる（押せない）
- 生地を整えて「次へ」→ ソース工程で「ヒント」が再び押せる → 押すと詳細文に変わり、ボタンが薄くなる
- ソースを塗って「次へ」→ チーズ工程では最初から「ヒント」が薄い（押しても変わる文がない）
- 回帰確認: ホームからメニュー開発の試作に入ると「ヒント」は押せて、ヒントシートが開き、閉じられる

## Screenshots

`docs/reports/screenshots/hint-button-938/`（390×844、deviceScaleFactor 2）。`before-*` は修正前の main（`60903e2`）、`after-*` は修正後です。

| # | 場面 | before | after |
|---|---|---|---|
| 1 | 生地・押す前 | ヒント 有効 | ヒント 有効 |
| 2 | 生地・押した後 | 文は変わるが、ヒントは**有効のまま**（2回目の押下では何も起きない） | 文が変わり、ヒントは**無効表示** |
| 3 | ソース・押す前 | 有効 | 有効 |
| 4 | ソース・押した後 | 有効のまま | 無効表示 |
| 5 | チーズ | 有効（押しても何も起きない） | 最初から無効表示 |
| 6 | メニュー開発でシートを開いた状態 | シートが開く | シートが開く（変更なし） |

## 影響範囲・既知の点

- 他の open PR との重なり: Draft PR #949（P5 ホームのタブバー）が `GameScreen.tsx` と `App.css` を変更していますが、ヒント周り・`.prepare-bake-bar` は触っていません。テキストの衝突は起きにくい見込みです。
- 練習（shop の `PRACTICE`、legacy の `GUIDED`）と Lunch Rush の注文も同じ規則になります（同じ注文カード・同じ判定）。
- 押した直後にボタンが `disabled` になるため、キーボード操作ではフォーカスがボタンから外れます。同じ動きをする ↩ ボタンと同じ扱いです。
- PR #943（調査レポート）は docs-only のまま別に残っています。本 PR はその「修正方針と対象ファイル」に沿った実装です。

## Definition of Done

- [x] Automated tests PASS（ローカル全件 + CI 全 15 チェック）
- [x] Human Verification screenshots
- [x] Human Verification video
- [x] Video validation PASS
- [x] Download link available（セッション内で直接提出）
- [x] Result Report updated
