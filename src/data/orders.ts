import { LATE_ORDERS, lateCatalogEnabled, mergeLate } from "./lateCatalog";
import type { RecipeId } from "./recipes";

export interface Order {
  id: string;
  recipeId: RecipeId;
  requestedBy: "mito";
  lineJa: string;
}

/** The ordinary orders. The late-catalog recipes' orders (./lateCatalog.ts) join `ORDERS` only when that catalog is enabled. */
const BASE_ORDERS: Order[] = [
  {
    id: "order-margherita",
    recipeId: "margherita",
    requestedBy: "mito",
    lineJa: "マルゲリータをひとつちょうだい。シンプルな味が好きなのよ。",
  },
  {
    id: "order-marinara",
    recipeId: "marinara",
    requestedBy: "mito",
    lineJa: "今日はあっさりマリナーラをちょうだい。トマトとにんにくがいい香りね。",
  },
  {
    id: "order-quattro-formaggi",
    recipeId: "quattro-formaggi",
    requestedBy: "mito",
    lineJa: "チーズたっぷりのクアトロ フォルマッジが食べたい！とろとろにしてね！",
  },
  {
    id: "order-genovese",
    recipeId: "genovese",
    requestedBy: "mito",
    lineJa: "緑のソースのジェノベーゼ、気になる〜！それをお願いします！",
  },
  {
    id: "order-bismarck",
    recipeId: "bismarck",
    requestedBy: "mito",
    lineJa: "まんなかに卵がのったビスマルク食べたい！とろとろのやつにして！",
  },
  {
    id: "order-funghi",
    recipeId: "funghi",
    requestedBy: "mito",
    lineJa: "きのこたっぷりのフンギを頼むよ！マッシュルームの香りがいいんだ。",
  },
  {
    id: "order-fugazza",
    recipeId: "fugazza",
    requestedBy: "mito",
    lineJa: "たまねぎたっぷりのフガッサを頼むよ！ランニング帰りにさっぱり食べたくて。",
  },
  {
    id: "order-salsiccia",
    recipeId: "salsiccia",
    requestedBy: "mito",
    lineJa: "ソーセージがいっぱいのサルシッチャにして！おなかいっぱい食べたいな！",
  },
  {
    id: "order-pepperoni",
    recipeId: "pepperoni",
    requestedBy: "mito",
    lineJa: "ペパロニピザちょうだい！ぼく、ペパロニがいちばん大好きなんだ！",
  },
  {
    id: "order-napoletana",
    recipeId: "napoletana",
    requestedBy: "mito",
    lineJa: "アンチョビのきいたナポリピザをお願いね。塩気がおいしそうだわ。",
  },
  {
    id: "order-tonno-e-cipolla",
    recipeId: "tonno-e-cipolla",
    requestedBy: "mito",
    lineJa: "ツナとたまねぎのトンノ・エ・チポッラをひとつ。さっぱりして良さそうだね。",
  },
  {
    id: "order-pizza-bianca",
    recipeId: "pizza-bianca",
    requestedBy: "mito",
    lineJa: "白いピッツァ・ビアンカをひとつちょうだい。あっさりいただけそうだわ。",
  },
  {
    id: "order-breakfast-pizza",
    recipeId: "breakfast-pizza",
    requestedBy: "mito",
    lineJa: "たまごとベーコンのブレックファストピザ！朝ごはんみたいで食べたいな！",
  },
  {
    id: "order-capricciosa",
    recipeId: "capricciosa",
    requestedBy: "mito",
    lineJa: "具だくさんのカプリチョーザをお願いします。今日はしっかり食べたくて。",
  },
  {
    id: "order-meat-lovers",
    recipeId: "meat-lovers",
    requestedBy: "mito",
    lineJa: "肉だらけのミートラヴァーズ頼むよ！今日はガッツリ食いたいんだ！",
  },
  // Progression 2.0 W1 I5b-3: the 10 W1 orders. `lineJa` is OD-I5B-1's owner-approved copy,
  // verbatim (docs/reports/TETO_PROGRESS2_W1_I5B_FRESH-AUDIT.md §17).
  {
    id: "order-melanzane-pizza",
    recipeId: "melanzane-pizza",
    requestedBy: "mito",
    lineJa: "ナスのメランザーネピザをお願いしようかな。バジルが爽やかで好きなんだ。",
  },
  {
    id: "order-parmigiana-pizza",
    recipeId: "parmigiana-pizza",
    requestedBy: "mito",
    lineJa: "ナスとチーズのパルミジャーナピザをお願いね。南イタリア風って素敵ね。",
  },
  {
    id: "order-bambino",
    recipeId: "bambino",
    requestedBy: "mito",
    lineJa: "ハムとコーンのバンビーノちょうだい！甘いコーンがいっぱいのやつ！",
  },
  {
    id: "order-hawaiian",
    recipeId: "hawaiian",
    requestedBy: "mito",
    lineJa: "パイナップルがのったハワイアンピザにして！どんな味か食べてみたいな！",
  },
  {
    id: "order-pizza-portuguesa",
    recipeId: "pizza-portuguesa",
    requestedBy: "mito",
    lineJa: "ピッツァ・ポルトゲーザにして！ハムも卵も入ってうまそうだな！",
  },
  {
    id: "order-pesto-tonno",
    recipeId: "pesto-tonno",
    requestedBy: "mito",
    lineJa: "ジェノベーゼソースとツナのペストトンノピザ、さわやかそう！食べてみたいな！",
  },
  {
    id: "order-new-haven-apizza",
    recipeId: "new-haven-apizza",
    requestedBy: "mito",
    lineJa: "ニューヘイブン風ピザって珍しい！あさりとにんにく、ぜひ食べてみたいな！",
  },
  {
    id: "order-pesto-caprese",
    recipeId: "pesto-caprese",
    requestedBy: "mito",
    lineJa: "ジェノベーゼソースにトマトをのせたペストカプレーゼピザ、さわやかで気になるな！",
  },
  {
    id: "order-pesto-patate",
    recipeId: "pesto-patate",
    requestedBy: "mito",
    lineJa: "じゃがいもとベーコンのペストパターテピザ、ほくほくで食べてみたいな！",
  },
  {
    id: "order-puttanesca-pizza",
    recipeId: "puttanesca-pizza",
    requestedBy: "mito",
    lineJa: "アンチョビとケッパーのプッタネスカをちょうだい。いい香りなんでしょうね。",
  },
  {
    id: "order-brazilian-calabresa",
    recipeId: "brazilian-calabresa",
    requestedBy: "mito",
    lineJa: "ブラジリアン・カラブレーザをお願いします。仕事帰りにガッツリ食べたくて。",
  },
  {
    id: "order-pesto-pollo",
    recipeId: "pesto-pollo",
    requestedBy: "mito",
    lineJa: "ペストポッロピザをお願いします。チキンとトマトでバランスがよさそうですね。",
  },
  {
    id: "order-pesto-gamberi",
    recipeId: "pesto-gamberi",
    requestedBy: "mito",
    lineJa: "ペストガンベリピザをお願いします。エビとバジルの香りがよさそうですね。",
  },
  {
    id: "order-vongole",
    recipeId: "vongole",
    requestedBy: "mito",
    lineJa: "あさりとパセリのヴォンゴレピザを頼むよ。あっさり食べられそうだね。",
  },
  {
    id: "order-pesto-vegetariana",
    recipeId: "pesto-vegetariana",
    requestedBy: "mito",
    lineJa: "ペストベジタリアーナピザをお願いします。野菜の彩りがきれいですね。",
  },
  {
    id: "order-ratatouille-pizza",
    recipeId: "ratatouille-pizza",
    requestedBy: "mito",
    lineJa: "野菜たっぷりのラタトゥイユピザを頼むよ！運動帰りにはこういうのが一番だ。",
  },
  {
    id: "order-aussie",
    recipeId: "aussie",
    requestedBy: "mito",
    lineJa: "ベーコンと卵のオージーピザをひとつ！ボリューム満点で最高だな！",
  },
  {
    id: "order-pesto-trapanese",
    recipeId: "pesto-trapanese",
    requestedBy: "mito",
    lineJa: "アーモンドとトマトのペストトラパネーゼピザ、香ばしそう！食べてみたいな！",
  },
  {
    id: "order-baba-ganoush-pizza",
    recipeId: "baba-ganoush-pizza",
    requestedBy: "mito",
    lineJa: "ナスと松の実のババガヌーシュピザ、香ばしそう！食べてみたいな！",
  },
  {
    id: "order-prosciutto-funghi",
    recipeId: "prosciutto-funghi",
    requestedBy: "mito",
    lineJa: "プロシュットフンギをいただけますか？生ハムときのこが合いそうですね。",
  },
  {
    id: "order-veggie-supreme-pizza",
    recipeId: "veggie-supreme-pizza",
    requestedBy: "mito",
    lineJa: "野菜どっさりのベジースプリームピザをひとつ！体が喜びそうだな。",
  },
  {
    id: "order-jamon-serrano-pizza",
    recipeId: "jamon-serrano-pizza",
    requestedBy: "mito",
    lineJa: "生ハムとルッコラのハモンセラーノピザ、さっぱりしてそう！食べてみたいな！",
  },
  {
    id: "order-calabresa-argentina",
    recipeId: "calabresa-argentina",
    requestedBy: "mito",
    lineJa: "サラミとオリーブのカラブレサ・アルヘンティーナ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-rucola-e-grana",
    recipeId: "rucola-e-grana",
    requestedBy: "mito",
    lineJa: "生ハムとルッコラ、グラナ・パダーノのルッコラ・エ・グラナ、おしゃれ！食べてみたいな！",
  },
  {
    id: "order-vegan-cashew-cheese-pizza",
    recipeId: "vegan-cashew-cheese-pizza",
    requestedBy: "mito",
    lineJa: "カシューチーズとパプリカ、ズッキーニのヴィーガンピザ、ヘルシーそう！食べてみたいな！",
  },
  {
    id: "order-pesto-salmone",
    recipeId: "pesto-salmone",
    requestedBy: "mito",
    lineJa: "サーモンとレモンのペストサーモン、爽やかそう！食べてみたいな！",
  },
  {
    id: "order-bacalhau",
    recipeId: "bacalhau",
    requestedBy: "mito",
    lineJa: "塩ダラのバカリャウピザ、ポルトガルの味みたい！食べてみたいな！",
  },
  {
    id: "order-full-english-pizza",
    recipeId: "full-english-pizza",
    requestedBy: "mito",
    lineJa: "フルイングリッシュピザをお願いします。ボリューム満点で元気が出そうです。",
  },
  {
    id: "order-palmito-pizza",
    recipeId: "palmito-pizza",
    requestedBy: "mito",
    lineJa: "パルミットのパルミットピザ、シャキシャキしてそう！食べてみたいな！",
  },
  {
    id: "order-polish-kielbasa",
    recipeId: "polish-kielbasa",
    requestedBy: "mito",
    lineJa: "ザワークラウトのポーリッシュ・キエルバサピザ、ちょっと酸っぱそう！食べてみたいな！",
  },
  {
    id: "order-porchetta-pizza",
    recipeId: "porchetta-pizza",
    requestedBy: "mito",
    lineJa: "ポルケッタのポルケッタピザ、ローズマリーの香りがしそう！食べてみたいな！",
  },
  {
    id: "order-salsiccia-e-friarielli",
    recipeId: "salsiccia-e-friarielli",
    requestedBy: "mito",
    lineJa: "ソーセージとフリアリエッリのサルシッチャ・エ・フリアリエッリ、ナポリの味みたい！食べてみたいな！",
  },
  {
    id: "order-brazilian-catupiry-corn-pizza",
    recipeId: "brazilian-catupiry-corn-pizza",
    requestedBy: "mito",
    lineJa: "カトゥピリとコーンのブラジリアンピザ、とろっとしてそう！食べてみたいな！",
  },
  {
    id: "order-jalapeno-popper-pizza",
    recipeId: "jalapeno-popper-pizza",
    requestedBy: "mito",
    lineJa: "ハラペーニョのポッパーピザ、ピリッとしてそう！食べてみたいな！",
  },
  {
    id: "order-pizza-feta-eliniki",
    recipeId: "pizza-feta-eliniki",
    requestedBy: "mito",
    lineJa: "フェタのピッツァ・エッリニキ、ギリシャの味みたい！食べてみたいな！",
  },
  {
    id: "order-pizza-moscow",
    recipeId: "pizza-moscow",
    requestedBy: "mito",
    lineJa: "イワシのピッツァ・モスクワ、海の幸たっぷりだね！食べてみたいな！",
  },
  {
    id: "order-pizza-bianca-ricotta",
    recipeId: "pizza-bianca-ricotta",
    requestedBy: "mito",
    lineJa: "リコッタのピッツァ・ビアンカ、やさしい味みたい！食べてみたいな！",
  },
  {
    id: "order-pizza-overload",
    recipeId: "pizza-overload",
    requestedBy: "mito",
    lineJa: "ホットドッグ入りのピザオーバーロード、具だくさんだね！食べてみたいな！",
  },
  {
    id: "order-california-style-pizza",
    recipeId: "california-style-pizza",
    requestedBy: "mito",
    lineJa: "アボカド入りのカリフォルニアスタイルをお願いします。軽やかでおしゃれですね。",
  },
  {
    id: "order-spinach-artichoke-pizza",
    recipeId: "spinach-artichoke-pizza",
    requestedBy: "mito",
    lineJa: "ほうれん草とアーティチョークのピザをひとつ。野菜とチーズが合いそうですね。",
  },
  {
    id: "order-eggplant-ricotta-pizza",
    recipeId: "eggplant-ricotta-pizza",
    requestedBy: "mito",
    lineJa: "ナスとリコッタのピザ、ミントが爽やかそう！食べてみたいな！",
  },
  {
    id: "order-new-zealand-lamb-pizza",
    recipeId: "new-zealand-lamb-pizza",
    requestedBy: "mito",
    lineJa: "ラムとさつまいものピザ、香りがよさそう！食べてみたいな！",
  },
  {
    id: "order-chilean-napolitana",
    recipeId: "chilean-napolitana",
    requestedBy: "mito",
    lineJa: "トマトとオレガノのチリ風ピザ、さっぱりしてそう！食べてみたいな！",
  },
  {
    id: "order-spanish-chorizo-pizza",
    recipeId: "spanish-chorizo-pizza",
    requestedBy: "mito",
    lineJa: "チョリソのスペイン風ピザ、ピリッとしてそう！食べてみたいな！",
  },
  {
    id: "order-frango-catupiry",
    recipeId: "frango-catupiry",
    requestedBy: "mito",
    lineJa: "チキンとカトゥピリのピザ、まろやかでおいしそう！食べてみたいな！",
  },
  {
    id: "order-shirasu-pizza",
    recipeId: "shirasu-pizza",
    requestedBy: "mito",
    lineJa: "しらすと大葉のピザをお願いできるかしら。レモンでさっぱりしてそうね。",
  },
  {
    id: "order-flammkuchen",
    recipeId: "flammkuchen",
    requestedBy: "mito",
    lineJa: "ベーコンとたまねぎのピザ、白いソースがおいしそう！食べてみたいな！",
  },
  {
    id: "order-sichuan-eggplant-pizza",
    recipeId: "sichuan-eggplant-pizza",
    requestedBy: "mito",
    lineJa: "ナスとピリ辛のピザ、青ねぎがのっておいしそう！食べてみたいな！",
  },
  {
    id: "order-grandma-pizza",
    recipeId: "grandma-pizza",
    requestedBy: "mito",
    lineJa: "シンプルなグランマピザをちょうだい。素朴な味が落ち着くわね。",
  },
  {
    id: "order-curry-pizza-japan",
    recipeId: "curry-pizza-japan",
    requestedBy: "mito",
    lineJa: "チキンとたまねぎのカレーピザ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-rendang-pizza",
    recipeId: "rendang-pizza",
    requestedBy: "mito",
    lineJa: "牛肉とスパイスのピザ、ぴりっとおいしそう！食べてみたいな！",
  },
  {
    id: "order-currywurst",
    recipeId: "currywurst",
    requestedBy: "mito",
    lineJa: "ソーセージにカレーソースのピザ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-tandoori-paneer-pizza",
    recipeId: "tandoori-paneer-pizza",
    requestedBy: "mito",
    lineJa: "チーズとピーマンのカレーピザ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-cuban-pizza",
    recipeId: "cuban-pizza",
    requestedBy: "mito",
    lineJa: "豚肉とハムのキューバンピザ頼むよ！ピクルスも入って絶対うまいよな！",
  },
  {
    id: "order-boscaiola",
    recipeId: "boscaiola",
    requestedBy: "mito",
    lineJa: "ボスカイオーラを頼むよ！きのことソーセージ、森の香りがたまらないね！",
  },
  {
    id: "order-porcini-pizza",
    recipeId: "porcini-pizza",
    requestedBy: "mito",
    lineJa: "ポルチーニのピザをひとつもらおうか。香りをどう引き出すか楽しみだ。",
  },
  {
    id: "order-pescatore",
    recipeId: "pescatore",
    requestedBy: "mito",
    lineJa: "王道のペスカトーレを頼むよ！魚介とトマトはやっぱり最高だね！",
  },
  {
    id: "order-jamaican-jerk-chicken-pizza",
    recipeId: "jamaican-jerk-chicken-pizza",
    requestedBy: "mito",
    lineJa: "パイナップルののったチキンのピザ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-supreme-pizza",
    recipeId: "supreme-pizza",
    requestedBy: "mito",
    lineJa: "具だくさんのトマトのピザ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-pizza-alla-norma",
    recipeId: "pizza-alla-norma",
    requestedBy: "mito",
    lineJa: "ナスとチーズのシチリア風ピザ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-potato-mayo-pizza",
    recipeId: "potato-mayo-pizza",
    requestedBy: "mito",
    lineJa: "ほくほくのじゃがいものピザ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-moussaka-style-pizza",
    recipeId: "moussaka-style-pizza",
    requestedBy: "mito",
    lineJa: "ナスとラム肉の、ギリシャ風のピザ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-nigerian-suya-pizza",
    recipeId: "nigerian-suya-pizza",
    requestedBy: "mito",
    lineJa: "牛肉とピーマンののったソースなしのピザ、おいしそう！食べてみたいな！",
  },
  {
    id: "order-ume-shiso-pizza",
    recipeId: "ume-shiso-pizza",
    requestedBy: "mito",
    lineJa: "梅のさわやかなピザ、おいしそう！食べてみたいな！",
  },  {
    id: "order-goulash-pizza",
    recipeId: "goulash-pizza",
    requestedBy: "mito",
    lineJa: "牛肉のグヤーシュピザをいただけますか。しっかり食べて元気をつけたいです。",
  },
  {
    id: "order-baingan-bharta-pizza",
    recipeId: "baingan-bharta-pizza",
    requestedBy: "mito",
    lineJa: "ナスたっぷりのインド風ピザをお願いします。スパイスの香りが楽しみですね。",
  },
  {
    id: "order-reina-pepiada-pizza",
    recipeId: "reina-pepiada-pizza",
    requestedBy: "mito",
    lineJa: "ベネズエラ風のクリーミーなピザ、おいしそう！",
  },
  {
    id: "order-pesto-burrata-pizza",
    recipeId: "pesto-burrata-pizza",
    requestedBy: "mito",
    lineJa: "ペスト・ブッラータを頼む。シンプルな組み合わせほど腕が出るからな。",
  },
  {
    id: "order-pizza-alla-crudaiola",
    recipeId: "pizza-alla-crudaiola",
    requestedBy: "mito",
    lineJa: "フレッシュな野菜がのったイタリアのピザ、おいしそう！",
  },
  {
    id: "order-pesto-noci-pizza",
    recipeId: "pesto-noci-pizza",
    requestedBy: "mito",
    lineJa: "ペスト・ノーチをひとつ頼むよ。甘みと塩気の加減を見せてもらおうか。",
  },
  {
    id: "order-buffalo-chicken",
    recipeId: "buffalo-chicken",
    requestedBy: "mito",
    lineJa: "ピリ辛のバッファローチキンピザにして！こういうの好きなんだよな！",
  },
  {
    id: "order-speck-e-brie",
    recipeId: "speck-e-brie",
    requestedBy: "mito",
    lineJa: "スペックエブリーをもらおうか。チーズと生ハム、素材勝負の一枚だな。",
  },
  {
    id: "order-apple-cinnamon-dessert",
    recipeId: "apple-cinnamon-dessert",
    requestedBy: "mito",
    lineJa: "あまいりんごのデザートピザ、食べてみたいな！",
  },
  {
    id: "order-diavola-pizza",
    recipeId: "diavola-pizza",
    requestedBy: "mito",
    lineJa: "ディアボラをひとつ頼むよ！辛いサラミの王道ピザが恋しくなってね！",
  },
  {
    id: "order-frutti-di-mare",
    recipeId: "frutti-di-mare",
    requestedBy: "mito",
    lineJa: "おっ、フルッティ・ディ・マーレがあるのかい！海の幸をたっぷり頼むよ！",
  },
  {
    id: "order-peruvian-aji-amarillo",
    recipeId: "peruvian-aji-amarillo",
    requestedBy: "mito",
    lineJa: "ペルーのアヒアマリージョのピザ、黄色いソースが気になるな！食べてみたいな！",
  },
  {
    id: "order-south-african-boerewors",
    recipeId: "south-african-boerewors",
    requestedBy: "mito",
    lineJa: "ボアヴォースピザをお願いします。ソーセージとチャツネが気になります。",
  },
  {
    id: "order-thai-chicken-pizza",
    recipeId: "thai-chicken-pizza",
    requestedBy: "mito",
    lineJa: "タイ風チキンピザ、ピーナッツの香りがしそう！食べてみたいな！",
  },
  {
    id: "order-peking-duck-pizza",
    recipeId: "peking-duck-pizza",
    requestedBy: "mito",
    lineJa: "北京ダックのピザ、甘いたれが合いそう！食べてみたいな！",
  },

  {
    id: "order-buffalo-cauliflower-pizza",
    recipeId: "buffalo-cauliflower-pizza",
    requestedBy: "mito",
    lineJa: "カリフラワーのバッファローピザ、どんな味か気になるな！",
  },
];

/** Every order the running build knows: `BASE_ORDERS`, plus the late-catalog orders when enabled (otherwise `BASE_ORDERS` itself). */
export const ORDERS: Order[] = mergeLate(BASE_ORDERS, LATE_ORDERS, lateCatalogEnabled()) as unknown as Order[];

/** Looks up the one Order for an explicit recipe id (Issue #39 Pizza Select: every recipe in
 *  ORDERS today maps 1:1 to a RecipeId, so this is a direct find, not a new data shape). */
export function findOrderForRecipe(recipeId: RecipeId): Order | undefined {
  return ORDERS.find((order) => order.recipeId === recipeId);
}

export interface NextOrderOptions {
  /** Prefer the margherita order (used on the very first play of a session). */
  preferFirst?: boolean;
  /** Avoid repeating this recipe id when picking randomly (used on replay). */
  excludeRecipeId?: string;
  /** Recipe ids already registered in the dex; undiscovered ones are prioritized. */
  dex?: string[];
  /** Recipe ids the player can currently make (see src/state/progression.ts's
   *  `availableRecipeIds`). When provided, only orders for these recipes are considered --
   *  undiscovered-priority below still applies within that subset. Omit (or pass every
   *  recipe id) to consider all recipes, which is what every existing call site does today
   *  since all 6 current recipes are always available (Starter Set). */
  availableRecipeIds?: string[];
}

function pickRandom(pool: Order[]): Order {
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Narrows `pool` to entries that don't repeat `excludeRecipeId`, unless that would empty it. */
function avoidRepeat(pool: Order[], excludeRecipeId: string | undefined): Order[] {
  if (!excludeRecipeId) return pool;
  const withoutRepeat = pool.filter((o) => o.recipeId !== excludeRecipeId);
  return withoutRepeat.length > 0 ? withoutRepeat : pool;
}

/** Narrows `ORDERS` to `availableRecipeIds` when given. Falls back to every order instead of
 *  an empty pool -- an order phase must never have zero candidates to pick from, even if
 *  availability data is unexpectedly empty (e.g. a corrupt/future ownership list). */
function availableOrders(availableRecipeIds: string[] | undefined): Order[] {
  if (!availableRecipeIds) return ORDERS;
  const filtered = ORDERS.filter((o) => availableRecipeIds.includes(o.recipeId));
  return filtered.length > 0 ? filtered : ORDERS;
}

export function getNextOrder(options: NextOrderOptions = {}): Order {
  const pool = availableOrders(options.availableRecipeIds);

  if (options.preferFirst) {
    return pool.find((o) => o.recipeId === "margherita") ?? pool[0];
  }

  const dex = options.dex ?? [];
  const undiscovered = pool.filter((o) => !dex.includes(o.recipeId));
  const finalPool =
    undiscovered.length > 0
      ? avoidRepeat(undiscovered, options.excludeRecipeId)
      : avoidRepeat(pool, options.excludeRecipeId);

  return pickRandom(finalPool);
}

export interface NextFreeOrderOptions {
  /** Recipe ids a guided round may start for right now: DISCOVERED and cookable
   *  (`canStartGuidedRound`, ../state/recipeDiscoveryState.ts). */
  guidedRecipeIds: readonly string[];
  /** Prefer the margherita order when it is in the pool (the very first round of a session). */
  preferFirst?: boolean;
  /** Avoid repeating this recipe id when picking randomly (used on replay). */
  excludeRecipeId?: string;
}

/**
 * Progression 2.0 W1 Discovery 2.0 (LK-8 / NF-1): the FREE order pool. Orders only for
 * `guidedRecipeIds` (DISCOVERED ∩ cookable), never undiscovered-first, and **fail closed**: an
 * empty pool returns `null` instead of falling back to every order (`getNextOrder`'s free-play
 * fallback would hand out an undiscovered recipe's name and reference). The caller starts a
 * Free Cooking round instead.
 */
export function getNextFreeOrder(options: NextFreeOrderOptions): Order | null {
  const pool = ORDERS.filter((o) => options.guidedRecipeIds.includes(o.recipeId));
  if (pool.length === 0) return null;
  if (options.preferFirst) return pool.find((o) => o.recipeId === "margherita") ?? pool[0];
  return pickRandom(avoidRepeat(pool, options.excludeRecipeId));
}
