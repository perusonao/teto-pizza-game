# Issue #941 — 炙り（Cooking Sear）操作・見せ方改善＋完成条件組み入れ Human Verification

- 対象ベース: `main` `047c4fa`（PR #1074 マージ後）を取り込んだ `feat/issue-941-cooking-sear`
- 対象レシピ／食材: **`salsiccia`（サルシッチャ）の `sausage`（ソーセージ）のみ**（他レシピ・他食材・Lunch Rush / Dinner には非拡張）
- 撮影環境: Linux Google Chrome（Playwright）、`390×844`（Authority viewport）および `360×800`（Secondary viewport）
- 準拠ポリシー: `docs/decisions/TETO_HUMAN-VERIFICATION-POLICY.md`

---

## 確認観点と判定サマリ

| 要件 | 確認観点 | 390×844 | 360×800 |
| --- | --- | --- | --- |
| (a) 操作改善 | ピザ全体一括のスライダー・5段階ボタン（`生`〜`まっくろ`）・再調整（`✓ 炙り済み` タップ）が動作し、従来の「🔥 長押しで炙る」も維持されている | PASS | PASS |
| (b) 段階の見せ方 | トッピング画面ピルに段階名バッジ、炙りレイヤーにゼロラグ進捗ゲージ＋段階名を表示。注文モード（サルシッチャ）では合格窓帯＋`目標：こんがり〜しっかり`を表示、メニュー開発では中立ゲージのみ（Anti-Oracle） | PASS | PASS |
| (c) 完成条件ゲート | 注文モードのサルシッチャで未炙り／浅い＝`UNDERSEARED`（失敗・+0 Pitz）、焦げ＝`OVERSEARED`（失敗・+0 Pitz）、`こんがり`〜`しっかり`（`[0.30, 0.90)`）で合格。スコア内訳に炙り軸なし | PASS | PASS |
| 発見（メニュー開発） | 未炙りソーセージで作ると identity 不一致（`ORIGINAL`）となり、調理法の手がかり文（`材料だけでなく、具材を炙るなど調理法も試してみよう。`）を表示。窓内に炙ればサルシッチャを発見 | PASS | PASS |
| 1画面収まり・重なり | 全画面で横・縦スクロール溢れ（`scrollWidth <= innerWidth` / `scrollHeight <= innerHeight`）なし | PASS | PASS |

---

## 収録スクリーンショット（計 20 枚・リポジトリに commit 済み）

| 番号 | `390×844` (Authority) | `360×800` (Secondary) | 確認内容 |
| --- | --- | --- | --- |
| 01 | `iphone-390x844-01-free-topping-raw-pill.png` | `iphone-360x800-01-free-topping-raw-pill.png` | メニュー開発・ソーセージ配置直後の `🔥 炙る 生` ピル表示 |
| 02 | `iphone-390x844-02-free-sear-open-raw.png` | `iphone-360x800-02-free-sear-open-raw.png` | メニュー開発の炙りレイヤー（中立ゲージ・目標帯なし・スライダー・5段階ボタン・長押しボタン） |
| 03 | `iphone-390x844-03-free-sear-golden-preview.png` | `iphone-360x800-03-free-sear-golden-preview.png` | `こんがり`（50%）選択時の即時プレビュー（ゲージ端とスライダーつまみの一致・色コントラスト） |
| 04 | `iphone-390x844-04-free-topping-seared-golden.png` | `iphone-360x800-04-free-topping-seared-golden.png` | `✓ 決定` 後にピザ全ピースへ一括反映、`✓ 炙り済み こんがり` ピル表示（タップで再調整可） |
| 05 | `iphone-390x844-05-free-unseared-original-clue.png` | `iphone-360x800-05-free-unseared-original-clue.png` | メニュー開発で未炙りのまま焼成 → identity 不一致（`ORIGINAL`）＋調理法の手がかり文表示 |
| 06 | `iphone-390x844-06-free-seared-discovered-salsiccia.png` | `iphone-360x800-06-free-seared-discovered-salsiccia.png` | メニュー開発で `こんがり` に炙って焼成 → サルシッチャ発見（`NEW DISCOVERY`） |
| 07 | `iphone-390x844-07-guided-unseared-failed.png` | `iphone-360x800-07-guided-unseared-failed.png` | 注文モード・未炙りサルシッチャ → Completion Gate `UNDERSEARED` 失敗（`ソーセージの炙りが足りません`・`+0 Pitz`） |
| 08 | `iphone-390x844-08-guided-overseared-failed.png` | `iphone-360x800-08-guided-overseared-failed.png` | 注文モード・`まっくろ` サルシッチャ → Completion Gate `OVERSEARED` 失敗（`ソーセージが焦げすぎて提供できません`・`+0 Pitz`） |
| 09 | `iphone-390x844-09-guided-sear-target-band.png` | `iphone-360x800-09-guided-sear-target-band.png` | 注文モード・サルシッチャの炙りレイヤー（合格窓帯＋`目標：こんがり〜しっかり` 表示） |
| 10 | `iphone-390x844-10-guided-seared-pass.png` | `iphone-360x800-10-guided-seared-pass.png` | 注文モード・`こんがり` で合格（`点数の内訳` がソース・具材の数・並べ方・焼きの 4 軸のみで炙り軸なし） |

---

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `issue-941-cooking-sear-hv-390x844.webm` (VP9 / `libvpx-vp9`, `yuv420p`, 25fps ※環境同梱 ffmpeg が VP9/WebM 専用ビルドのため WebM 形式で保存、`TETO_HUMAN-VERIFICATION-POLICY.md` §5 準拠) | 390×844 | 72.84s | 7,224,271 bytes | PASS |

Download: セッション内直接提出（リポジトリ非コミット、`artifacts/review/issue-941-cooking-sear-hv-390x844.webm`、およびセッション成果物ディレクトリへ複製・`TETO_HUMAN-VERIFICATION-POLICY.md` §6 準拠）

Video Verification: PASS

### 動画検証結果（§8）
- ファイル存在・`file size > 0`（7,224,271 bytes）を確認
- `/opt/ms-playwright/ffmpeg-1013/ffmpeg-linux` によりメタデータ（`vp9`, `yuv420p`, `390x844`, `25 fps`, `00:01:12.84`, `793 kb/s`）および先頭〜終端（EOF）までの全フレームデコード（`exit 0`・エラー 0 件）を確認
- 抽出フレーム（9 枚）を目視確認し、390×844 viewport 全体・対象 UI・操作遷移が欠けなく映っていることを確認

### この動画で確認できる内容
- **メニュー開発（Shop モデル実画面 `/`）**: `🔥 炙る 生` ピル → 炙りレイヤー（中立ゲージ・目標帯なし）→ **従来の「🔥 長押しで炙る」** で炙り確定 → `✓ 炙り済み` タップで再オープン → **5段階ボタン（`こんがり`）＆スライダー（75% `しっかり`）** で一括再調整・確定 → 再オープンして `生` へ戻し未炙りで焼成 → `ORIGINAL` 結果＋調理法の手がかり文（`材料だけでなく、具材を炙るなど調理法も試してみよう。`）が表示されること
- **メニュー開発（発見）**: `こんがり` に炙って焼成・カット → サルシッチャが発見されること
- **注文モード（Order Board 実画面 `/`・`OVERSEARED` 失敗）**: 注文カードからサルシッチャを開始 → 炙りレイヤーに合格窓帯＋`目標：こんがり〜しっかり` が表示されること → `まっくろ` を選んで焼成 → `FAILED`（`ソーセージが焦げすぎて提供できません`・`+0 Pitz`）となること
- **注文モード（合格・非スコア軸確認）**: `こんがり` を選んで焼成・カット → 合格し、`点数の内訳` に炙りスコア軸が追加されていないこと

---

## Definition of Done（`TETO_HUMAN-VERIFICATION-POLICY.md` §12）

- [x] Automated tests PASS（ローカル: lint / build / `test-vitest-shards.mjs` / sear・discovery・persistence Vitest / Chrome E2E 8/8；CI は最新 HEAD で再実行確認中）
- [x] Human Verification screenshots（`390×844`・`360×800` 計 20 枚＋`INDEX.md` commit 済み）
- [x] Human Verification video（`390×844`・72.84s・リポジトリ非 commit）
- [x] Video validation PASS（メタデータ・全フレームデコード・抽出フレーム目視）
- [x] Download link available（セッション内直接提出＋ファイルパス・メタデータ記載）
- [x] Result Report updated（本 `INDEX.md` および PR #1062 本文／コメント）
