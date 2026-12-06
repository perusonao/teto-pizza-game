# サイクル10 サルシッチャの検証（#824）

基点は main `ccf7c182`。レシピはトマトソース1、モッツァレラ2、ソーセージ3。監査台帳の `sausage` は脂粒入りの断面で識別できるため「問題なし」とされていた。今回はサルシッチャ単体の画面で主役としてのサイズを再評価した。

| 食材 | 大きさ・色・形 | 全体のバランス | 本物への近さ・判定 |
| --- | --- | --- | --- |
| ソーセージ | 元の茶赤色、脂粒、2枚の断面は読み取れる。大きい1片の幅は焼成後でピザ径の3.5%から10.8%に拡大 | 以前は焼成後のモッツァレラの面積に対し小さな点に見えた。変更後は6片が具材として判別でき、チーズやソースも見える | **実問題あり → サイズ修正**。実物には粗くちぎる作例と輪切りの作例があるため、現行レシピでは輪切りを維持 |
| トマトソース | 赤い塗布面が焼成で深みを増す | 赤い下地が乳白色のチーズ、茶色の肉と区別できる | **問題なし**。実物のトマトベースと同じ構成 |
| モッツァレラ | 白い小片が焼成で不規則に広がる | ソーセージ拡大後も肉の形を隠さない | **問題なし**。焼成で溶けた乳白色の面が実物に近い |

Chromium 390×844 で同じ位置に3配置し、各画面で大きいソーセージ断面の外側パスを計測。配置、焼成、RESULT の順にピザ径比 4.3%、3.5%、3.8% から、すべて約10.8%へ。新しいSVG枠はピザ径の24%。形、元の配色、既存の焼き目、選択アイコンを保持し、調理中の見本にも比例サイズを適用した。値はゲーム画面の計測値で、写真を測って得た値は含まない。

実物参照は Ensahequ 撮影の「Pizza con salsiccia - San Vigilio.jpg」（Macondo、San Vigilio、イタリア）。Cloud のネットワーク制限により、原典のファイル取得は許可待ち。[Wikimedia Commons 原典](https://commons.wikimedia.org/wiki/File:Pizza_con_salsiccia_-_San_Vigilio.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

合わせて、トマトとモッツァレラにソーセージを合わせた実物例を参照した。[Andiamo Trattoria のサルシッチャピザ](https://orderonline.andiamotrattoria.com.au/chippendale/) · [Napola Pizzeria の輪切りの作例](https://www.tripadvisor.com/Restaurant_Review-g4346072-d25412252-Reviews-Napola_Pizzeria-Corminboeuf_Canton_of_Fribourg.html)

| 390×844 | Before | After |
| --- | --- | --- |
| 配置直後 | [画像](before-placed.png) | [画像](after-placed.png) |
| 焼成後・カット前 | [画像](before-baked.png) | [画像](after-baked.png) |
| RESULT | [画像](before-result.png) | [画像](after-result.png) |
| 拡大見本 | [画像](before-reference.png) | [画像](after-reference.png) |
