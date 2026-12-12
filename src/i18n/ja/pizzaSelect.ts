/** Practice pizza select screen (#1176 stage 4). Text moved verbatim from `PizzaSelectScreen.tsx`. */
export const pizzaSelect = {
  title: "練習するピザを選ぼう！",
  home: "ホーム",
  practiceNote: "ここで作るピザは練習です（Pitz・評判は入りません）",
  card: {
    ariaUnrated: "{name}、まだ注文で評価されていません",
    ariaRated: "{name}、最高評価{stars}つ星、BEST {score}",
    ariaShortSuffix: "、材料が足りません",
    unrated: "★ —（注文で評価）",
    short: "材料が足りません",
  },
  prompt: {
    firstDiscovery: "まずはメニュー開発で1枚目のピザを見つけよう！",
    discoverable: "まだ開発していないメニューが、今の材料で作れるかも！",
    shop: "お店に新しい材料が入荷しているよ！",
    toShop: "お店を見る",
    toFreeCook: "メニュー開発へ",
  },
  detail: {
    backAria: "レシピ一覧に戻る",
    back: "一覧へ戻る",
    restock: "お店で補充する",
    cook: "このピザを作る！",
  },
} as const;
