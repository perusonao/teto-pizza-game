# P3 ホーム骨格 — Result Report

正本: `docs/design/TETO_PHASE4_UI-REVIEW_INVENTORY-AND-SCOPE_2026-11-28.md` §5.4 P3、§6 Q3(c)・Q5(a)・Q6(a)・Q11(a)・Q12。

## 実装内容（shop モードのホーム）
1. **タイトル看板** — 店名「てっちゃんのピザ屋さん」をヘッダーから外し、ヒーローの上に木の看板（`h1`、`data-testid="home-sign"`）として置いた。ヘッダーには 🍕 マークと既存のチップ（Pitz・研究ポイント・メニュー・設定）を残した。
2. **情報カード** — 既存の評判帯（`data-testid="home-reputation"`）を情報カードに組み替えた。★＋小さく数値（Q3(c)）、称号タグ（例「見習い（屋台）」）、「次のランクまで あと N（次の称号）」、未開発「あと N品」、Pitz、メニュー n/60。
3. **2×2 行動ボタン** — 注文を受ける（橙）／メニュー開発（水色）／お店（緑）／ランチラッシュ（黄）。P1 の `--teto-action-*` 変数を使い、お店用に `.home-action--shop` を追加した。DOM 順は行ごと（読み上げ順＝見た目の順）。最初のメニュー開発前はメニュー開発が primary になるが、4 つの位置は動かない（layout contract L-O を維持）。「メニューから選んで練習する」リンクは 2×2 の下に残した。

## 判断と注意点
- **★ の数と称号ラダーの対応**: 設計書は称号が 6 段（見習い→匠）、モックの ★ が 5 段で、§6 Q3 は「★ と評判ランクの対応は Owner が確定」としている。対応は設計書から一意に読み取れないため、★ を何個出すかのメーターは作らず、★ マーク＋評判の数値と称号タグを並べる形にした。**Owner の確定が必要。**
- **入口の重複**: 2×2 の「お店」と、下段の既存カード（ピザ図鑑・お店・材料・ランキング・特別注文）が両方ある。入口の整理は P5（Q5(a)）の範囲なので、この PR では下段を変えていない。ヘッダーのチップと情報カードで Pitz とメニュー数も二重に表示しているが、これもヘッダー／タブバーの整理（P5）に合わせて解消する前提。
- **legacy**: ホームの骨格は shop モードだけを変えた（Q12）。legacy のヘッダー・CTA（2+1）は以前と同じ。共通 CSS の追加は shop 用クラスに限っている（Q11(a)）。
- 範囲外のまま: ヒーローの絵（P4）、タブバー（P5）、黒板の実データ重ね（P4）、結果画面（P10）、図鑑（P7）。

## テスト
- unit: `src/components/shopModelUi.phase2a.test.tsx` に 3 件追加（看板、情報カード、2×2）。`src/components` + `src/screens` 134 ファイル・2596 件パス。既存テストの削除・skip・緩和なし。
- e2e（ローカル、iphone-390x844）: shop-service-orders-2a / shop-practice-2b / shop-stage-3b / shop-research-points-3c / shop-dinner-3e / shop-hints-3d / r8-pending-round / progression2-p3-3-onboarding がパス。layout-contract LC-4（layout-chromium）がパス。
- **既知の失敗（main でも同じ）**: `e2e/ui-color-foundation.spec.ts` の「02-dex」と「03-shop」は、ボタン名に P2 以前の文言（`/ピザ図鑑 開発/`、`/ショップ NEW/`）を使っているため、origin/main（35eac35）でも同じく失敗することを確認した。P3 の変更が原因ではないので、この PR では直していない（P1/P2 側の追随として別途対応が必要）。

## 証跡
- before/after: `docs/reports/screenshots/ui-p3-home-skeleton/{before,after}/home-shop-fresh-390x844.png`（`?progression=shop`、新しいセーブ）
- HV 動画（390×844）: ユーザーへ直接送付（リポジトリには置かない）

## CI follow-up（2026-11-29）
- shop モードの旧下段「お店」カードを外し、お店への入口を P3 の 2×2 行動ボタンに一本化した。legacy ホームでは旧「お店」カードを維持し、その他の旧入口には触れていない。
- `e2e/ui-color-foundation.spec.ts` の 02-dex は下段の「ピザ図鑑」情報カード、03-shop は 2×2 の `.home-action--shop` から開くよう追随した。シート背景色の検証内容は変更せず、HOME のお店色も削除した旧カードではなく同じ 2×2 カードで確認する。
- 上記「既知の失敗」に記載した 02-dex / 03-shop のセレクタ不一致は、この follow-up で解消した。
- ローカル確認: 対象 Vitest 36件、重量級の `gameReducer.dinner.test.ts` / `HintSheet.hint5.test.tsx` 56件、Chromium 390×844 の対象 Playwright 9件が PASS。`npm run lint` と `npm run build` も PASS（既存 warning のみ）。
