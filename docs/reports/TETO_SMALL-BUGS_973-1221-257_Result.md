# 小さい独立バグ3件（Refs #973 #1221 #257）Result

共通の型: 別の画面（市場・仕入れ枠の編集）へ行くと元の画面が一度アンマウントされ、ローカル状態が失われていた。

| Issue | 不具合 | 修正 |
|---|---|---|
| #973 | 図鑑で段階タブを切り替え → 「市場で買う」→ 「図鑑へ戻る」で先頭の段階に戻る | 選んだタブを App が保持。図鑑を開き直すと従来どおり |
| #1221 | 市場でカートに入れる → 仕入れ枠「入れ替える」→「やめる」でカートが消える（食材庫タブも市場タブに戻る） | カートとタブを引き継ぐ。市場を離れると従来どおり破棄 |
| #257 | 特別注文の詳細 → 「市場で補充する」→「特別注文へ戻る」で一覧に戻る | 開いていた詳細を保持。HOME から入ると一覧 |

対象外（未修正）: 図鑑のスクロール位置、市場の分類タブの選択。材料不足のとき詳細の制限時間が「調整中」と表示される点は、撮影中に気づいたのみで未調査。

## テスト

- 追加: `src/App.dexStageReturn.test.tsx`、`src/App.shopCartReturn.test.tsx`、`src/App.dinner.test.tsx` の #257 ケース（いずれも修正前は失敗、修正後は成功）
- `npm ci` → `npm test`（15575 passed / 19 skipped）、`npm run build`、`npm run lint`（error 0）
- E2E はローカルでは実行していない（CI で確認）
- スクリーンショット: `docs/reports/screenshots/small-bugs-973-1221-257/`（before = main、after = 本ブランチ）。Chromium での撮影で、実機は未確認

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| small-bugs-973-1221-257.mp4（H.264） | 390×844 | 31.7s | 744K | PASS |

Download: セッション内直接提出

Video Verification: PASS

確認する点: (1) 市場から図鑑へ戻っても「一人前」タブのまま (2) 仕入れ枠の編集をやめてもカート（1パック）が残る (3) 市場から戻ると特別注文1の詳細のまま
