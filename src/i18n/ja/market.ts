/** Market pane (#1176 stage 5). Text moved verbatim from `MarketPane.tsx`. */
export const market = {
  pack: {
    scatter: "1パック {pizzas}ピザ分（{packQuantity}個）",
    plain: "1パック {pizzas}ピザ分（{packQuantity}回分）",
  },
  cartPreview: {
    scatter: "カート：{packs}パック（＋{pizzas}ピザ分・{quantity}個）",
    plain: "カート：{packs}パック（＋{pizzas}ピザ分・{quantity}回分）",
  },
  empty: "このカテゴリで買える材料はまだありません",
  badge: {
    orderNeed: "注文に必要",
    new: "NEW 入荷",
    starter: "スターター",
  },
  stock: {
    none: "在庫 なし",
    count: "在庫 {stock}",
  },
  full: "✅ 満タン（自動補充は3時間ごと）",
  untilFull: "⏰ 満タンまで {countdown}",
  first: "初回",
  onePack: "1パック",
  packsAria: "{nameJa}のパック数",
  decrease: "{nameJa}を1パック減らす",
  increase: "{nameJa}を1パック増やす",
  bought: "買いました ＋{n}枚分",
  maxPacks: "1回に入れられるのは{n}パックまでです",
} as const;
