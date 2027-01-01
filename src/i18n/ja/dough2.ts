/** Dough 2.0 readout words (#1176 stage 5). Text moved verbatim from `logic/dough2/dough2Readout.ts`. */
export const dough2 = {
  guide: {
    touch: "生地の上から触ってね",
    press: "まんなかを押してつぶそう（長押しで広がる）",
    spread: "中心から外へなでて、リングまで広げよう",
    gather: "うすい所は、外から内へなでて寄せよう",
    goodSize: "いい大きさ！「次へ」で進めよう",
    gathering: "内へ寄せているよ",
    holding: "押したまま…じわじわ広がっているよ",
    rounded: "寄せて丸くなった！",
    toCorners: "四すみに向かって外へなでよう",
    fillGaps: "すき間をうめるように外へなでよう",
    filled: "いっぱいに広がった！「次へ」で進めよう",
  },
  size: {
    small: "まだ小さい",
    almost: "もう少し",
    good: "いい大きさ",
    large: "大きめ",
  },
  round: {
    perfect: "まんまる",
    round: "まるい",
    slightly: "少しいびつ",
    uneven: "いびつ",
  },
  corners: {
    reached: "とどいた",
    not: "まだ",
  },
  coverage: {
    full: "いっぱい",
    gaps: "すき間あり",
  },
  nextDisabled: {
    press: "「次へ」には大きさが足りないよ（リングまで広げよう）",
    spread: "「次へ」にはあともう少しリングまで広げよう",
    squarePress: "「次へ」には生地を押し広げる必要があるよ",
    squareCorners: "「次へ」には四すみがあと{n}か所足りないよ",
    squareFill: "「次へ」には型のすき間をもう少し埋めよう",
  },
} as const;
