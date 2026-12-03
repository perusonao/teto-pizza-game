# Issue #982 画面1（ホーム）：画面の埋まり方 再改修 — Result Report

- 日付: 2026-12-02
- Issue: #982（画面1：ホームのみ先行実装。画面2・画面3は未変更）
- ベース `main`: `97094bb`（PR #977 / Issue #966 マージ後）
- ブランチ: `feat/home-fill-982`
- 対象: shop モード（本番既定）のホーム画面のレイアウトのみ。ロジック・数値・文言・legacy モード・他画面は未変更。

---

## 1. 変更内容

Issue #966 の成果（ステータスカードの統合・「研究 N」ラベル・1 画面スクロールなし・P1 配色トークン・5 形態横広ヒーロー）を維持したまま、Issue #982 画面 1 の数値条件・構図条件を満たすようにホーム画面のレイアウトを再改修した。

| 箇所 | 変更前（`97094bb`） | 変更後（本 PR） |
|---|---|---|
| ステータスカード下端→ヒーロー絵→ボタン群の縦空白合計（390×844） | DOM 実測 **65.7px**（上 32.3px＋下 33.3px）／画像余白含む視覚空白 **77px**（上 36px＋下 41px） | DOM 実測 **34.5px**（上 16.7px＋下 17.8px）／視覚空白 **45px**（上 19px＋下 26px）へ圧縮（**60px 以下を達成**） |
| ステータスカード下端→ヒーロー絵→ボタン群の縦空白合計（360×800） | DOM 実測 **41.4px**（上 20.2px＋下 21.2px）／視覚空白 **52px** | DOM 実測 **10.2px**（上 4.6px＋下 5.6px）／視覚空白 **18px** |
| 「注文を受ける」の面積・階層 | 2×2 等面積グリッド（390×844 で `175×78 = 13,650 px²`、他 3 ボタンと同一面積 **1.00×**） | **全幅 1 行の主役 CTA**＋下段 3 列（`メニュー開発` / `仕入れ` / `ランチラッシュ`、アイコン上＋ラベル下）。390×844 で **`362×82 = 29,683 px²`** vs 他 3 ボタン `115×78 = 8,943 px²`（**3.32×**）、360×800 で **`332×82 = 27,223 px²`** vs `105×78 = 8,163 px²`（**3.33×**） |
| 1 画面収納・ステータス統合・「研究 N」ラベル | 維持済み | 全ビューポート（`390×844` / `360×800` / `390×750` / `390×664` / `360×640`＋セーフエリア 47/34）でスクロールなし・1 画面収まりを維持。ステータス統合・`🔬 研究 N` ラベル・P1 配色トークン（4 色）・文言・DOM 順は完全維持 |

### 変更ファイル

- `src/screens/HomeScreen.tsx` — shop モードの `.home-cta-row--grid` 内 4 ボタンのアイコンとラベルを `<span className="home-action__icon">` / `<span className="home-action__label">` で囲み、下段 3 列での縦積みレイアウトに対応（`textContent`・文言・並び・コールバック・legacy 分岐は一切未変更）
- `src/App.css` — `.home-screen--tabbed` 配下のタイトルバー・ステータスカード・ヒーロー帯（アスペクト比安全ガード `@container home-hero (min-aspect-ratio: 1.6)` 追加）・1＋3 アクショングリッド（`.home-action--order` 全幅行＋下段 3 列）・特別注文カード・タブバーおよび短画面ブレイクポイント（`max-height: 760px` / `600px`）を調整
- `e2e/home-hero-stage-p4.spec.ts` — Issue #982 画面 1 の数値条件（ステータスカード下端→ヒーロー絵→ボタン群の縦空白合計 ≤ 60px、主 CTA 面積・幅が他 3 ボタンの 2 倍超）を回帰アサーションとして追加

---

## 2. 数値条件の実測結果（Chromium）

### 空白合計・面積・1 画面収まりの Before / After 比較

| ビューポート・状態 | 区分 | `scrollH / clientH` | `scrollW / clientW` | 縦空白合計（DOM: 上＋下） | 視覚空白合計（実ピクセル: 上＋下） | 「注文を受ける」サイズ（面積） | 他 3 ボタン（面積） | 面積比 | 判定（≤60px） |
|---|---|---:|---:|---:|---:|---|---|---:|---|
| 390×844 新規 / 屋台 | Before | 844 / 844 | 390 / 390 | 65.7px（32.3＋33.3） | 77px（36＋41） | 175×78（13,650 px²） | 175×78（13,650 px²） | 1.00× | 未達 |
| **390×844 新規 / 屋台** | **After** | **844 / 844** | **390 / 390** | **34.5px（16.7＋17.8）** | **45px（19＋26）** | **362×82（29,683 px²）** | **115×78（8,943 px²）** | **3.32×** | **PASS** |
| 360×800 新規 / 屋台 | Before | 800 / 800 | 360 / 360 | 41.4px（20.2＋21.2） | 52px（23＋29） | 160×78（12,480 px²） | 160×78（12,480 px²） | 1.00× | — |
| **360×800 新規 / 屋台** | **After** | **800 / 800** | **360 / 360** | **10.2px（4.6＋5.6）** | **18px（7＋11）** | **332×82（27,223 px²）** | **105×78（8,163 px²）** | **3.33×** | **PASS** |
| **390×844 中盤（人気店）** | **After** | **844 / 844** | **390 / 390** | **34.5px（16.7＋17.8）** | **43px（19＋24）** | **362×82（29,683 px²）** | **115×78（8,943 px²）** | **3.32×** | **PASS** |
| **390×664 Safari 可視高** | **After** | **664 / 664** | **390 / 390** | **50.6px（24.3＋26.3）** | — | **362×52（18,823 px²）** | **117×50（5,833 px²）** | **3.23×** | **PASS** |
| **360×640 Safari 可視高** | **After** | **640 / 640** | **360 / 360** | **45.3px（21.7＋23.7）** | — | **332×52（17,263 px²）** | **107×50（5,333 px²）** | **3.24×** | **PASS** |

---

## 3. テスト結果（対象テストのみローカル実行、全量は PR の CI）

- `npm run lint`: PASS（0 errors、新規警告なし）
- `npm run build`（`tsc -b && vite build`）: PASS
- Vitest（対象 6 files / 58 tests — `App.homeHero.p4.test.tsx`, `App.homeTabBar.p5.test.tsx`, `HomeScreen.ctaLayout.test.tsx`, `shopModelUi.phase2a.test.tsx`, `shopModelUi.phase3a.test.tsx`, `shopModelUi.phase3c.test.tsx`）: PASS
- Playwright E2E（対象 4 specs、`iphone-390x844` + `iphone-360x800`、**計 44 tests ALL PASS** — 390×844: 22 / 360×800: 22）:
  - `e2e/home-hero-stage-p4.spec.ts`: PASS（全 5 形態＋39→40 昇格＋#966/#982 空白合計 ≤ 60px・主 CTA 面積優位検証）
  - `e2e/home-one-screen-p5.spec.ts`: PASS（全 5 高さ＋セーフエリア 47/34 でスクロールなし・1 画面収まり）
  - `e2e/ui-color-foundation.spec.ts`: PASS（P1 配色トークン 4 色維持を確認）
  - `e2e/shop-research-points-3c.spec.ts`: PASS（`🔬 研究 N` 表示・獲得・リロード保持・ヒント連携）

---

## 4. スクリーンショット

保存先: `docs/reports/screenshots/home-fill-982/`

| 区分 | 390×844 | 360×800 | 備考 |
|---|---|---|---|
| Before（新規） | `before-fresh-390x844.png` | `before-fresh-360x800.png` | 改修前（`97094bb`） |
| After（新規） | `after-fresh-390x844.png` | `after-fresh-360x800.png` | 改修後（初期状態） |
| Before（屋台） | `before-stall-390x844.png` | `before-stall-360x800.png` | 改修前（評判 0・Pitz 1,240） |
| After（屋台） | `after-stall-390x844.png` | `after-stall-360x800.png` | 改修後（評判 0・Pitz 1,240） |
| Before / After（中盤人気店） | `before-popular-390x844.png` / `after-popular-390x844.png` | — | 評判 110・人気店・特別注文解放 1 |
| Before / After（Safari 可視高） | `before-safari-390x664.png` / `after-safari-390x664.png` | `before-safari-360x640.png` / `after-safari-360x640.png` | S390 / S360 1 画面確認 |

---

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `teto-home-fill-982_390x844.webm` | 390×844 | 28.04s | 1.49 MB | PASS |

- Download: セッション内生成済み（リポジトリには未コミット：`artifacts/review/teto-home-fill-982_390x844.webm`）。本番ビルド `vite preview`（Chromium）で撮影。
- 形式・コーデック: WebM / VP8（`libvpx`, `yuv420p`, `390×844`, `25 fps`, `1,493,580 bytes`）。本環境の Playwright 同梱 `ffmpeg` が `libx264` / MP4 muxer を含まないため WebM のまま保持（`TETO_HUMAN-VERIFICATION-POLICY.md` §5 準拠）。

Video Verification: PASS（`ffmpeg` で `vp8` / `390×844` / `28.04s` / `1,493,580 bytes` を確認し、冒頭・中盤・終盤フレームを抽出して全シーン欠けなしを目視検証済み）

### この動画で確認できる観点

- ステータスカード下端→ヒーロー絵→ボタン群の縦の空白が圧縮され、1 画面に詰まりよく収まっていること
- 「注文を受ける」が全幅行として色・面積の両面で主役になり、下段 3 列（`メニュー開発` / `仕入れ` / `ランチラッシュ`）との階層が明快なこと
- 各アクション（注文ボード・仕入れ・ピザ図鑑・特別注文）への遷移とホームへの戻りが正常に動作すること
- 初期（屋台）・中盤（人気店・研究 18）・最高ランク（伝説の店・研究 32）のいずれでもステータスカード統合と「研究 N」ラベル・1 画面収まりが崩れないこと

---

## 5. 最新 `main` への rebase・競合解消（2026-12-03）

- rebase 先 `main`: `125715e`（PR #979 / PR #981 / PR #986 / PR #987 マージ後）
- 判断に迷う競合（Owner 判断待ち）: **なし**

### 競合内容と解消方針

| ファイル | rebase 時の状態 | 競合・重複箇所と解消方針 |
|---|---|---|
| `src/screens/HomeScreen.tsx` | **コンフリクト発生**（手動解消） | `main` 側（PR #981）の「仕入れ」→「市場」改称と、本 PR（#983）の `.home-action__icon` / `.home-action__label` span 分割が `data-testid="home-action-shop"` ボタンで衝突。両方を統合し、`<span className="home-action__icon" aria-hidden="true">{"\u{1F6D2}"}</span>{" "}<span className="home-action__label">市場</span>` とした。 |
| `src/App.css` | 自動マージ成功（内容検証済み） | `main` 側（PR #979）の `.hint-sheet` / `.hint-sheet--u3` の余白・`max-height` 修正（6011〜6470 行付近）と、本 PR（#983）の `.home-screen--tabbed` ホーム余白圧縮・1＋3 グリッド改修（10377 行以降）は別領域で競合なし。双方の変更が残っていることを目視およびテストで確認済み。 |
| `src/components/shopModelUi.phase2b.test.tsx` | 自動マージ成功（内容検証済み） | `main` 側（PR #987）の「点数の内訳」モーダル検証と、本 PR（#983）の `aria-hidden` アイコン除外に伴う `メニュー開発` ボタンのアクセシブル名検証が共存していることを確認済み。 |

### rebase 後の対象テスト・ビルド検証結果（全量テストは PR の CI に委任）

- `npm run lint`: PASS（0 errors）
- `npm run build`（`tsc -b && vite build`）: PASS
- Vitest（対象 12 files / **101 tests ALL PASS** — `App.homeHero.p4.test.tsx`, `App.homeTabBar.p5.test.tsx`, `HomeScreen.ctaLayout.test.tsx`, `HomeScreen.discovery.test.tsx`, `HomeScreen.rankingLabel.test.tsx`, `shopModelUi.phase2a.test.tsx`, `shopModelUi.phase2b.test.tsx`, `shopModelUi.phase3a.test.tsx`, `shopModelUi.phase3c.test.tsx`, `App.dialogStacking.test.tsx`, `TrialNotebookSheet.test.tsx`, `GameScreen.researchContext.test.tsx`）: PASS
- Playwright E2E（対象 5 specs、`iphone-390x844` + `iphone-360x800`、**計 48 tests ALL PASS**）:
  - `e2e/home-hero-stage-p4.spec.ts` / `e2e/home-one-screen-p5.spec.ts` / `e2e/ui-color-foundation.spec.ts` / `e2e/shop-research-points-3c.spec.ts` / `e2e/research-ux-phase1.spec.ts`（PR #979 の二重ダイアログ解消の回帰確認を含む）

### スクリーンショット差し替え

- `docs/reports/screenshots/home-fill-982/` 配下の全 14 枚（Before 7 枚＝`main` `125715e`、After 7 枚＝rebase 後 `feat/home-fill-982`）を、本番ビルド `vite preview`（Chromium）上で **「市場」表示（アクションボタン・下部タブバー双方）** にて撮り直し差し替え済み。
- DOM 実測値（390×844 縦空白合計 34.5px・主 CTA `362×82` vs 他 3 ボタン `115×78`、360×800 縦空白合計 10.2px、Safari 可視高 390×664 / 360×640 で 1 画面収まり）は rebase 前と完全一致することを確認済み。
