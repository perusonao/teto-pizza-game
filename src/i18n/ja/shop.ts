/** Shop (market) overlay (#1176 stage 5). Text moved verbatim from `ShopOverlay.tsx`. */
export const shop = {
  pack: {
    scatter: "{pizzas}ピザ分（{quantity}個）",
    plain: "{pizzas}ピザ分",
  },
  newHint: "🎨 新しいピザのヒントになるかも",
  owned: "持っている材料",
  bought: "{name}を買いました！（{quantity}）",
  tryInMenuDev: "メニュー開発で使ってみよう",
  restocked: "{name}を補充しました！（{quantity}）",
  orderNeed: "注文に必要な材料：{names}",
  separator: "・",
  reputationProgress: "評判があと{remaining}で{title}：新しい材料が入荷",
  reputationHint: "評判が上がると、材料が入荷します",
  emptyCategory: "このカテゴリで買える材料はまだありません",
  badge: {
    orderNeed: "注文に必要",
    new: "NEW 入荷",
    outOfStock: "在庫なし",
  },
  stock: "在庫",
  first: "初回",
  restock: "補充",
  buy: "買う",
  restockButton: "補充する",
  shortfall: "あと {n} Pitz たりません",
  title: "市場",
} as const;
