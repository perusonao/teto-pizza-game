# P4 ホーム画面の店イラスト段階切り替え — Result Report

- 日付: 2026-12-01
- PR: Draft（merge は Owner 承認待ち）
- 正本: `docs/design/TETO_PHASE4_UI-REVIEW_INVENTORY-AND-SCOPE_2026-11-28.md` の M3／P4／Q1
- 素材: PR #948（`src/assets/shops/shop-*.webp`、1080×1620）
- 前提: PR #949（P5 タブバー）マージ後の main（`bfead16`）から作業
- 対象: shop モード（本番の既定）のホーム。legacy のホームは変えていない

## 1. 変わったこと

ホームのヒーロー中央の「てっちゃんの円形バストアップ」を、**今の段階の店の絵**（全身のてっちゃん入り）に差し替えた。
ヒーローの枠（レンガ壁・高さ 204px）、吹き出し、左右のミト・ブルー、その他のホーム要素・配置は変えていない。

| 評判 | 称号（店の形） | 絵 |
|---|---|---|
| 0〜39 | 見習い・駆け出し（屋台） | `shop-stall.webp` |
| 40〜109 | 一人前（小さな店） | `shop-small.webp` |
| 110〜209 | 職人（人気店） | `shop-popular.webp` |
| 210〜339 | 達人（有名店） | `shop-famous.webp` |
| 340〜 | 匠（伝説の店） | `shop-legendary.webp` |

- 絵は高さ 176px（旧バストアップと同じ）、4:5 で上下の余白だけ切り詰め（旗の先と足元の影）、角丸 16px・クリーム色の枠。P5 の「低い画面ではヒーローが縮む」仕組み（`cqh`）にもそのまま乗る。
- 段階が上がった瞬間：昇格したラウンドの結果画面からホームに戻ると、ホームはすでに新しい絵になっている（e2e と動画で確認）。特別な演出・吹き出しは追加していない（結果画面の「○○に昇格しました！」が既にあるため）。
- 将来の「店の規模」（拡張費の支払いで絵が切り替わる）は作っていない。絵の選択は `src/screens/shopHeroArt.ts` の 1 関数に閉じているので、後でそこを差し替えれば済む。

## 2. 切り替えの判定に使った既存の段階ロジック

新しい段階判定は作っていない。既存のものをそのまま使っている。

- **`rankForReputation(reputation)`**（`src/logic/progression/shopRank.ts`）— 評判から称号を引く既存関数。各称号の `stage`（屋台／小さな店／人気店／有名店／伝説の店）を持つ `SHOP_RANKS` を使う。
- **`ShopReputationStatus.rank`**（`src/logic/progression/shopStatus.ts` の `shopReputationStatus` → `buildShopReputationStatus`）— ホームが既に受け取っている状態（`HomeScreen` の `shopStatus` prop）。情報カードの「見習い（屋台）」表示と同じ値。
- 状態の元は **`shopProgress.reputation`**（セーブの `shopProgress`）。絵の選択は保存しない（毎回評判から導く）。
- 区切りは既存の解禁しきい値 **`REPUTATION_TABLE.chapterFloors`（0／40／110／210／340）** と一致する（駆け出し 15 は称号だけで店の形は屋台のまま）。単体テストで「絵が変わる評判 = chapterFloors の 2 番目以降」を固定した。

新規: `shopHeroArtFor(rank)`（`src/screens/shopHeroArt.ts`）— `rank.stage` → 画像の対応表だけ。未知の stage は屋台に倒す。

## 3. 変更ファイル

- `src/screens/shopHeroArt.ts`（新規）— stage → 画像
- `src/screens/HomeScreen.tsx` — shop モード（`shopStatus` あり）のときだけ中央を店の絵に。legacy は従来のバストアップ
- `src/App.css` — `.home-hero__shop`（＋タブ付きホームでの高さ追従）
- テスト: `src/screens/shopHeroArt.test.ts`、`src/App.homeHero.p4.test.tsx`、`e2e/home-hero-stage-p4.spec.ts`

## 4. テスト

- 単体: `shopHeroArt.test.ts`（各帯の境界 0/15/39/40/109/110/209/210/339/340、切替点 = chapterFloors、5 段階すべてに別の絵、未知は屋台）、`App.homeHero.p4.test.tsx`（App をセーブ付きで起動し、評判 39/40/110/210/340 で絵と情報カードの称号が一致）
- e2e（`home-hero-stage-p4.spec.ts`）: 新規セーブで屋台・画像読み込み済み・ヒーロー枠内、評判 40/110/210/340 の各絵、**評判 39 から実際に 1 注文こなして 40 を越え、ホームに戻ると小さな店**
- 既存 e2e の回帰確認（ローカル Chromium、390×844／360×800）: `home-one-screen-p5`（ホームがスクロールなしで 1 画面に収まる）、`shop-service-orders-2a` — すべて PASS
- typecheck・lint・vitest 全件: PR の CI を正とする

## 5. スクリーンショット（390×844）

`docs/reports/screenshots/p4-home-hero-stage/`

| before | after |
|---|---|
| `before-stall.png`（評判 0） | `after-stall.png`（屋台） |
| `before-popular.png`（評判 110） | `after-popular.png`（人気店） |
| — | `after-small.png` / `after-famous.png` / `after-legendary.png` |

段階の出し分けは、セーブの `shopProgress.reputation` を書き換えて確認した。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `teto-p4-home-hero-stage_390x844.mp4` | 390×844 | 36.3s | 654 KB | PASS |

Download: セッション内直接提出（リポジトリには commit していない）。codec H.264（Playwright の WebM を ffmpeg で変換）、ローカル dev サーバー（Chromium）で撮影。

Video Verification: PASS（ffprobe で h264／390×844／36.3s を確認、フレームを抜き出して下記の各場面が映っていることを確認）

この動画で確認すること:

- 評判 39 のホーム：ヒーローは屋台の絵（左右にミト・ブルー）
- 注文を受ける → マルゲリータを作る → 結果画面「一人前（小さな店）に昇格しました！」
- ホームに戻ると、ヒーローがすでに小さな店の絵に変わっている（情報カードも「一人前（小さな店）」）
- 続けてセーブ書き換えで人気店 → 有名店 → 伝説の店の絵
