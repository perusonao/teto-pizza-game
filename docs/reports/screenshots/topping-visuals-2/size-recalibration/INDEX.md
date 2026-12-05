# Issue #824 食材サイズ再調整

変更前は main `634c4e70`。Chromium の 390×844 CSS px でフンギ、ビスマルク、ブレックファストピザを同じ手順で調理した。

| 食材・測定対象 | 配置直後 Before → After | RESULT Before → After | 実物の目安 |
| --- | ---: | ---: | --- |
| キノコ・大きいスライス1枚の傘幅 | 6.1% → 16.9% | 6.8% → 16.9% | 大きめのマッシュルームの傘 1.5〜2.25インチなら12インチ径の12.5〜18.8% |
| 玉子・白身の幅 | 29.1% → 29.1% | 43.0% → 43.0% | #1007 の25〜30%、#1012 の焼成後40〜45% |
| ベーコン・大きい短冊1本の長さ | 7.5% → 7.5% | 8.4% → 8.4% | 12インチ径に1インチの短冊で8.3% |

各 SVG の輪郭をローカル座標で計測し、線幅と画面上の拡大率を掛けて生地の外径で割った。食材全体が回転しても比較できるように、キノコとベーコンは手前1枚をそれぞれの横軸に沿って計測した。RESULT の率はカットで分割表示された食材の元の輪郭を示す。

マッシュルームの参照は業務用スライスの傘径0.5〜2.25インチ・厚さ3/16インチ。ゲームでは大きいスライスであることが読めるように上寄りの比率を採用し、傘裏に濃い焼き色、断面に暖かい黄褐色と厚みを加えた。シメジは軸つきで写っている例を色・立体感の参照にした。写真は撮影角度や具材の向きが異なるため、比率は記載寸法から換算した。[業務用マッシュルームの規格](https://southmill.com/our-customers/foodservice/) · [フンギの写真](https://commons.wikimedia.org/wiki/File:Pizza_Funghi_mit_Pizzahalter.JPG) · [茶色いシメジのピザ](https://www.chefkoch.de/rezepte/3460371515504579/Pizza-Raja-mit-Bacon-und-braunen-Shimeji-Pilzen.html) · [ベーコンピザの分量](https://www.fleischmanns.ca/en/baking-recipes/bring-on-the-bacon-pizza) · [玉子 #1007](https://github.com/perusonao/teto-pizza-game/pull/1007) · [玉子 #1012](https://github.com/perusonao/teto-pizza-game/pull/1012)
