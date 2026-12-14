# ランチラッシュと発見モードの修正

- #1115｜週間ランキングの読み込みが10秒でタイムアウトし、既存のエラー表示から再試行できる。遅れて返った応答は表示を上書きしない。開始直後のタイマーは #1124 で修正済み。1440×900 では開始画面・プレイ中・再読み込み後で横幅と横位置が一致し、報告された幅の変化は再現しなかった。
- #899｜発見モードでソースを塗らず、手持ちのソースに在庫切れがある場合、焼く直前に該当品名を表示する。「調理に戻る」と「ソースなしで焼く」から選べる。
- #914｜発見モードでソース・チーズ・具材を未選択のまま生地を操作すると、既存の表示形式で工程に対応した案内が出る。注文モードの自動選択と通常の入力処理は維持。

## 検証

- Vitest の対象5ファイル171件、型チェックと本番ビルド、lint が通過。
- Chromium の発見モードとランチラッシュの E2E が 390×844 と 360×800 で通過。既存の PC 1440×900 の幅テストも通過。
- Vitest の全体実行はローカルでタイムアウトが出たため中断。全体と WebKit の結果は [PR のチェック](https://github.com/perusonao/teto-pizza-game/pull/1228/checks) を参照。
- Human Verification はローカル Chromium。週間ランキングは応答の停止と再試行をテスト用レスポンスで再現。共有 Preview と本番での実機検証は未実施。

## スクリーンショット

| 操作 | 修正前 | 修正後 |
| --- | --- | --- |
| チーズ未選択で生地を操作 | [修正前](screenshots/lunch-rush-discovery-fixes/before-cheese-selection.png) | [修正後](screenshots/lunch-rush-discovery-fixes/after-cheese-selection.png) |
| 在庫切れのソースがある状態で焼く | [修正前](screenshots/lunch-rush-discovery-fixes/before-sauceless-bake.png) | [修正後](screenshots/lunch-rush-discovery-fixes/after-sauceless-bake.png) |
| 週間ランキングの応答が10秒以上止まる | [修正前](screenshots/lunch-rush-discovery-fixes/before-weekly-ranking.png) | [修正後](screenshots/lunch-rush-discovery-fixes/after-weekly-ranking.png) |

## Human Verification Videos

| Video | Viewport | Duration | Size | Codec | Verification |
| --- | --- | ---: | ---: | --- | --- |
| teto-discovery-899-914.mp4 | 390×844 | 15.16秒 | 230,500 bytes | H.264 | PASS |
| teto-lunch-rush-1115.mp4 | 390×844 | 21.20秒 | 138,320 bytes | H.264 | PASS |

発見モードの3工程の案内、在庫切れ確認のキャンセル、ソースなしでの焼き開始を収録。ランチラッシュはランキングのタイムアウト、再試行、調理開始を収録。確認動画は作業環境の共有ダウンロード領域に保存。チャットの直接ダウンロードリンクは提供できていない。

Video Verification: PASS
