/** Notices, labels and short lines built in `src/state` (#1176 stage 10). Moved verbatim from the state modules named per group. */
export const stateCopy = {
  materialUnlock: {
    lead: "\u{1F195} 新しい材料が入荷：",
    separator: "・",
  },
  sear: {
    unseared: "材料だけでなく、具材を炙るなど調理法も試してみよう。",
    underseared: "炙り加減が浅いかも。もう少ししっかり炙ってみよう。",
    overseared: "炙り加減が強すぎたかも。焦げる手前で止めてみよう。",
    method: "材料だけでなく、炙り加減などの調理法も見直してみよう。",
    // Issue #1375: the order card line while the sear gate would refuse the pizza. 「炙る」 / 「炙り済み」 are the stage buttons.
    cardNeeded: "焼く前に「炙る」で{name}をこんがりさせよう！",
    cardShallow: "{name}の炙りが浅いよ。「炙り済み」を押して足そう！",
    cardBurnt: "{name}が焦げてるよ。「炙り済み」を押して直そう！",
    cardFallbackName: "具材",
  },
  navigation: {
    backToOrders: "注文へ戻る",
    backToDex: "図鑑へ戻る",
  },
  originalResult: {
    duplicateTrial: "\u{1F4D3} 前にも同じ材料の組み合わせで作ったよ（試作#{number}）",
    neutralLead: "ピザ図鑑にはまだ載っていないピザ！",
    targetlessNote: "ヒントを見ながら、次に試す材料を考えてみよう。",
  },
  regularsView: {
    declineUnavailable: "あと {n} 件の注文を提供すると、また断れます",
    declineConfirmRequest: "{name}の依頼を断りますか？（満足度は変わりません）",
    declineConfirmOrder: "{name}の注文を断りますか？（満足度は変わりません）",
    requestReward: "成功で +{pitz} Pitz・評判 +{reputation}・♥ +{satisfaction}",
  },
  starterRefill: {
    soon: "まもなく",
    hoursMinutes: "あと{hours}時間{minutes}分",
    hours: "あと{hours}時間",
    minutes: "あと{minutes}分",
  },
  recipeChapter: {
    title: "第{chapter}章",
  },
  advice: {
    sauceThin: "ソースが少なめかも。もう少し広く塗ってみよう。",
    panShape: "材料だけでなく、生地の形や調理法も見直してみよう。",
  },
  regularsBook: {
    stageNames: ["屋台", "小さな店", "人気店", "有名店", "伝説の店"],
    notYetMet: "はじめまして",
    lockedHint: "{stage}で会える",
    storyNeedsFirstVisit: "はじめて注文を届けると読めます",
    storyNeedsMilestone: "「{name}」になると読めます",
    storyNeedsRecipe: "思い出のピザがメニューに入ると読めます",
    storyNeedsFullGame: "本編のメニューで読めます",
  },
  menuDevTarget: {
    shapeSquare: "生地：しかく型",
    shapeRound: "生地：まる型",
    sauce: "{sauce}：{value}",
    sauceJoin: "＋",
    method: "調理法：{base}{late}{sear}",
    methodLate: "＋{late}{n}種",
    methodSear: "＋{sear}{n}種",
    ingredient: "{name}{count}{late}{sear}",
    ingredientCount: "×{n}",
    ingredientMark: "（{mark}）",
    others: "ほか×{counts}",
    othersJoin: "・",
  },
  orderCondition: {
    quality: "★{stars} 以上で提供",
    time: "調理 {seconds} 秒以内",
  },
  howLayer: {
    tray: "生地の形",
    finish: "焼いたあとにのせる",
    sear: "炙る",
    line: "作り方には、{items} などがあるよ。",
    itemJoin: "・",
  },
  saveExport: {
    regulars: "常連",
    shopGrowth: "店の成長",
    shopSetup: "メニュー・仕入れの選択",
    advancedOrders: "上級注文",
  },
} as const;
