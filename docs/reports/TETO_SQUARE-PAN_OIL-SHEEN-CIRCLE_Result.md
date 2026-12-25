# 四角天板に大きな白い円が出る不具合の修正 — Result

## 判定: 不具合（仕様ではない）

- Owner 実機スクリーンショット: 四角い生地の具材工程（モッツァレラ 3、にんにく配置中、ソースはオリーブオイル）に大きな白い円の輪郭。
- 原因: `.pizza-sauce-oil-sheen`（`src/App.css`、Issue #159 P1 のオリーブオイルの艶）。丸い生地用の `border-radius: 50%` と
  白い内側リング（`box-shadow: inset 0 0 0 1.5px ...`）を持ち、四角天板（`.pizza-dough--square-pan`）向けの上書きがなかった。
- 仕様でない根拠:
  - CSS のコメントは、このリングを「生地自身の縁のすぐ内側をなぞる」ものと定義している。四角天板では縁をなぞっていない。
  - `docs/reports/TETO_SQUARE-DOUGH_A_Shape-Foundation_Result.md` は `.pizza-sauce-oil-sheen` を「形状対応が必須（D2 / #537）」に分類していた。
    D2 で焼き上がりのオーバーレイ等には上書きが入ったが（`squarePanStage.css`）、このレイヤーは漏れていた。
- 影響: 四角天板でオリーブオイル単独のソースを使う場合（ソース工程以降）。スコア・セーブには影響しない（装飾レイヤーのみ）。

## 修正

`src/components/square/squarePanStage.css` に 1 ルール追加。艶レイヤーの枠を天板の枠（6%〜94%、角丸 3.41%）に合わせた。
`clip-path` で切り取ると内側リングが消えるため、枠そのものを移した。丸い生地の見た目は変えていない。

## テスト

- `e2e/square-pan-oil-sheen.spec.ts`（新規）: 四角天板で艶の枠が天板と一致し円でないこと、丸い生地では円のままであること。
  390×844 / 360×800 で PASS。CSS を外すと四角天板のテストだけが失敗することを確認。
- `npx tsc -b` PASS、`npm run lint` は既存の warning のみ、`vitest run src/components` 211 files / 2988 tests PASS。全体は CI で確認。

## Screenshots

`docs/reports/screenshots/square-pan-oil-sheen/{before,after}/`（390×844。after は 360×800 も）。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `square-pan-oil-sheen-390x844.mp4`（H.264） | 390×844 | 70.6s | 821 KB | PASS（自動撮影。コンタクトシートで内容確認、全編デコード確認） |

Download: セッション内で直接提出（repository には commit しない）。

Video Verification: PASS

確認ポイント:

- 四角い生地のソース・チーズ・具材の各工程で大きな円が出ないこと。
- オリーブオイルの艶と縁取りが天板の四角に沿うこと。
- 丸い生地は従来どおりであること。

未実施: iPhone 実機 Safari での確認（Owner HV）。Chromium の撮影であり、WebKit は CI の E2E で確認する。
