/** Menu / supply slot pickers (#1176 stage 5). Text moved verbatim from `ShopSlotScreens.tsx`. */
export const shopSlots = {
  menu: {
    title: "メニューを選ぼう",
    unit: "品",
    note: "はずしたピザの注文はお休みになるよ。あとからいつでも入れ替えられるよ",
    firstOpenIntro: "注文を受ける前に、店に出すピザを{slots}品まで選んでね。決めると注文ボードが開くよ",
    confirmFirst: "この内容で注文ボードへ",
  },
  sort: {
    mostMade: "よく作った順",
    newest: "新しい段階から",
    lowStock: "在庫が少ない順",
  },
  home: "🏠 ホーム",
  cancel: "やめる",
  supply: {
    title: "仕入れる材料を選ぼう",
    unit: "種",
    uses: "メニュー{uses}品で使うよ",
    stock: "在庫 {stock}",
    stockAndUses: "在庫 {stock}・メニュー{uses}品",
    note: "はずした材料も、残っている分は使えるよ",
    firstOpenIntro: "市場を開く前に、並べる材料を{slots}種まで選んでね。決めると市場に入れるよ（あとから変更OK）",
    confirmFirst: "この内容で市場へ",
  },
  separator: "・",
  missing: "{names}{more}がないと、作れないピザが出ちゃうよ",
  moreSuffix: " ほか{n}種",
} as const;
