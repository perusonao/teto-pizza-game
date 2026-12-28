# ランチラッシュ：時間切れ直前の1枚が集計から漏れる不具合 — Result

## 再現（main `b3df9d3`）

4枚目が完成して「+1 SERVED (4)」が出たあと、「次の注文へ」を押す前に時間切れになる（または締切後に押す）と、
結果は成功3枚・`lunchRushBestServed` 3 だった。App テストと Chromium 390×844 の両方で再現。

## 原因

集計（`SERVE`）は「次の注文へ」のタップでだけ送られていた。パネルの「+1 SERVED」は未集計の1枚を先に足して表示していた。

## 修正

- 締切前に完成した時点（焼き上がり、CUT などがあるレシピはその確定）で集計する。締切以後の完成は数えない。
- 提供パネルが出たままランが終わった場合は、その1枚の図鑑登録と在庫消費も確定する（次の注文は引かない）。

## 仕様上の変化（Owner 確認事項）

- Save R8 の L-1 は「提供していないピザは、時間切れでも在庫が戻る」だった。締切前に完成したピザは提供扱いになるため、
  時間切れでは在庫が戻らない。HOME で抜ける・リロードする場合は従来どおり戻る。
- HUD の枚数は「次の注文へ」を待たず、完成した時点で増える。
- 完成後に HOME で抜けた場合、そのランは破棄される（従来どおり）。

## 画像（390×844）

`docs/reports/screenshots/lunch-rush-last-pizza/`（before / after：提供パネルと結果）

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| lunch-rush-last-pizza-before.mp4（H.264） | 390×844 | 37.3 s | 900 KB | PASS（不具合が映る） |
| lunch-rush-last-pizza-after.mp4（H.264） | 390×844 | 39.7 s | 947 KB | PASS |

Download: セッション内直接提出（repository には commit しない）

Video Verification: PASS（全編デコード可。Owner の Human Verification は未実施）

確認点：4枚目の提供パネルの「+1 SERVED (4)」と、時間切れ後の結果の成功枚数。時間切れはテスト用の時計を進めて起こしている。
