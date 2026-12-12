/** Shop scale body (market / pantry tabs, cart) (#1176 stage 5). Text moved verbatim from `ShopScaleBody.tsx`. */
export const shopScale = {
  tabsAria: "市場と食材庫",
  tabMarket: "🛒 市場",
  tabPantry: "🧺 食材庫",
  supplyEdit: "仕入れ枠 {selected}/{slots}　入れ替える",
  orderNeedInCart: "注文に必要な材料：{names}（カートに入れてあります）",
  separator: "・",
  outsideSupply: "{names}は仕入れ枠の外だよ。「入れ替える」で選ぶと買えるよ",
  purchased: "{n}品を買いました（−{total} Pitz／残り {balance} Pitz）",
  cartAria: "カート",
  packs: "{n}パック",
  total: "合計 {total} Pitz{rest}",
  afterBalance: " → 残り {afterBalance} Pitz",
  clear: "空にする",
  buy: "買う",
} as const;
