# サイクル16 カプリチョーザの検証（#824）

基点は main `18d94c98`。レシピはトマトソース1、モッツァレラ2、マッシュルーム2、オレガノ1、ハム1、ブラックオリーブ2。ブラックオリーブとハムを対象に、調理画面を確認した。

| 食材 | 大きさ・色・形 | 全体のバランス | 本物への近さ・判定 |
| --- | --- | --- | --- |
| ブラックオリーブ | Before は穴や断面がない黒点。After は濃い紫黒の輪切り2片に、種穴・厚み・小さな艶を描いた | 2配置が計4片になり、ハムやキノコより小さく、焼成後にも見分けられる | **実問題あり・修正済み**。実物には種抜きの丸ごとを使う作例もあり、ゲームでは切断面が読める輪切りにした |
| ハム | サイクル11・12の `HamSlices`。淡いピンクの薄片と加熱後の焼き縁が読み取れる | 1配置の薄片はひとかたまりに見えず、オリーブとも区別できる | **問題なし**。薄切りの加熱ハムを載せる作例と形・色の方向が合う |

390×844 Chromium の同一手順で、生地の外径に対する描画枠を計測した。ブラックオリーブは配置直後10.2%、焼成後8.3%、RESULT 8.9%から、3画面とも17.0%の2片入り枠へ。大きい1片は外径約8.5%。ハムは3画面とも約28%の描画枠。写真のピクセル実測値は含まない。調理中のサムネイルと拡大見本も placed SVG と比例寸法を使用する。

## 参照資料

ハムと黒オリーブを使う32cmの作例、および加熱ハムと黒オリーブを使うナポリ式レシピを比較に使用した。[360 Pizza Capricciosa の写真](https://www.kifli.hu/95561-360-pizza-capricciosa) · [Davide Esposito の Pizza Capricciosa](https://www.pizzanapoletanadoc.it/pizza-capricciosa/)

再配布候補の Marco Verch 撮影「Pizza Capricciosa mit Schinken, Artischocken und Oliven」は CC BY 4.0。画像の取得が Cloud のプロキシで HTTP 403 となったため、このフォルダにはゲームの比較画像を収録している。[写真の出典](https://foto.wuestenigel.com/foto/522369-pizza-capricciosa-mit-schinken-artischocken-und-oliven/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

| 390×844 | Before | After |
| --- | --- | --- |
| 配置直後 | [画像](before-placed.png) | [画像](after-placed.png) |
| 焼成後・カット前 | [画像](before-baked.png) | [画像](after-baked.png) |
| RESULT | [画像](before-result.png) | [画像](after-result.png) |
| 拡大見本 | [画像](before-reference.png) | [画像](after-reference.png) |
