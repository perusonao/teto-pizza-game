# 食材UI Cycle 45 ペスカトーレ（#824）

MENU_CATALOG のボスカイオーラ（Cycle 44）の次の一品。変更前のムール貝は、配置後も選択アイコンのままで小さく、焼き色も変化しなかった。

- ムール貝1個につき片殻1枚。生地直径の26%の枠内に、30 cmのピザ換算で長さ約6.6 cmの細長い殻を描く。配置座標から±180°の範囲で向きを決める。
- 丸いあさりと区別できるよう殻は濃紺、内側は真珠色。あさりと同じ加熱の境界値で身だけが4段階で縮み、淡い杏色から橙色、焦げ茶へ変わる。
- 共通描画のためフルッティディマーレのムール貝2個にも適用。選択アイコン、エビ、あさり、にんにく、パセリ、チーズ、ソース、レシピと採点は変更なし。

Chromium で e2e/topping-visuals-pescatore.spec.ts の操作を使用。変更前は b80f88e3 に撮影手順のみ追加。WebKit は配布元の HTTP 403 によりローカル未確認。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| 見本 | [前](before/reference-iphone-390x844.png) / [後](after/reference-iphone-390x844.png) | [前](before/reference-iphone-360x800.png) / [後](after/reference-iphone-360x800.png) |
| 選択 | [前](before/select-iphone-390x844.png) / [後](after/select-iphone-390x844.png) | [前](before/select-iphone-360x800.png) / [後](after/select-iphone-360x800.png) |
| 配置 | [前](before/placed-iphone-390x844.png) / [後](after/placed-iphone-390x844.png) | [前](before/placed-iphone-360x800.png) / [後](after/placed-iphone-360x800.png) |
| 結果 | [前](before/result-iphone-390x844.png) / [後](after/result-iphone-390x844.png) | [前](before/result-iphone-360x800.png) / [後](after/result-iphone-360x800.png) |
