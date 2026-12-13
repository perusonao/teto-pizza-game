/** Menu / supply slot pickers (#1176 stage 5). Text moved verbatim from `ShopSlotScreens.tsx`. */
export const shopSlots = {
  menu: {
    title: "メニューを選ぼう",
    unit: "品",
    note: "はずしたピザの注文はお休みになるよ。あとからいつでも入れ替えられるよ",
  },
  sort: {
    mostMade: "よく作った順",
    newest: "新しい段階から",
  },
  home: "🏠 ホーム",
  cancel: "やめる",
  supply: {
    title: "仕入れる材料を選ぼう",
    unit: "種",
    uses: "メニュー{uses}品で使うよ",
    note: "はずした材料も、残っている分は使えるよ",
  },
  separator: "・",
  missing: "{names}{more}がないと、作れないピザが出ちゃうよ",
  moreSuffix: " ほか{n}種",
} as const;
