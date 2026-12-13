/** Display labels and short lines built in `src/logic` (#1176 stage 10). Moved verbatim from the logic modules named per group. */
export const logicLabels = {
  efficiency: {
    good: "スムーズ",
    normal: "ふつう",
    slow: "ゆったり",
  },
  panDoneness: {
    best: "ちょうどいい！",
    early: "まだ赤みが残ってる",
    timeout: "出し遅れた…",
    burnt: "焦げちゃった…（煙が出る前に！）",
  },
  researchEntry: {
    unknownPizza: "？？？ピザ",
    unknownPizzaLetter: "？？？ピザ {letter}",
    withUnlock: "{head}（{name}）",
  },
  researchFeedback: {
    sauce: "ソース",
    cheese: "チーズ",
    topping: "トッピング",
    howLayerNote: "／材料はそろっている",
    positive: "{name}○",
    negative: "{name}×",
    collapsed: "ほか{n}件×",
    category: "{category}: {items}",
  },
  postDiscovery: {
    researchNext: "\u{1F50E} 次のピザを研究する",
    researchNextChoose: "\u{1F50E} 次のピザを選んで研究する",
    shopNewMaterial: "\u{1F6D2} 新しい食材を見る",
    dex: "\u{1F4D6} ピザ図鑑を見る",
  },
  deduction: {
    toppingClause: "トッピングは{n}種類使うよ",
  },
  shopStage: {
    menuHeading: "{title}のメニュー",
    unlockLabel: "{title}で解放",
    awaitingTitleFirst: "{recipe}のレシピが判明した！",
    awaitingTitleAgain: "{recipe}ができた！（レシピ判明ずみ）",
    awaitingBody: "{form}になったらメニューに載せよう！",
    awaitingDexLine: "{form}でメニュー入り",
  },
  bakeAssist: {
    nowCaption: "今だよ！",
  },
  starterWait: {
    blockedTitle: "\u{23F0} {countdown}でスターター食材が届きます",
    blockedText: "トマトソース・モッツァレラ・バジルが自動で補充されます。待つ間も、練習・メニュー開発・ランチラッシュは遊べます。",
    partialText: "\u{23F0} スターター食材は{countdown}で自動補充されます（市場で1パック30 Pitzでも購入できます）",
    marketLink: "\u{1F6D2} 市場で買う",
  },
  sauceLive: {
    spreadMore: "もう少し広げよう",
    smoothThickArea: "厚いところを広げよう",
    keepRimClear: "耳は残そう",
    good: "いい感じ！",
  },
  pantry: {
    sortShelf: "棚の順",
    sortLowStock: "残りが少ない順",
    stockWithCount: "ピザ{pizzas}枚分（{stock}個）",
    stock: "ピザ{pizzas}枚分",
  },
  scoringReason: {
    bakeTargetV2: "このレシピの焼成目標データ (bakeTarget) が不正なため、Scoring 2.0 の Bake はこの結果を採点できません（フェイルクローズ）。",
    referenceV2: "このレシピの Reference/必須材料データが不正なため、Scoring 2.0 はこの結果を採点できません（フェイルクローズ）。",
    noSauceV3: "このピザはソースを使わないため、ソースは評価しません。",
    squarePanV3: "四角い天板の生地・レイアウトは Scoring 3.0 初版の対象外です（O-6、注文に出てくる時点で作る）。",
    noPieceGroupsV3: "お手本に具材のグループがないため、個数・レイアウトを採点できません。",
    bakeTargetV3: "このレシピの焼き目標のデータが正しくないため、焼きは採点しません。",
    doughV3: "生地の形のデータが正しくないため、生地は採点しません。",
  },
  nearMiss: {
    privacyFallback: "おしい！あと少し、なにかが違うみたい…？",
  },
} as const;
