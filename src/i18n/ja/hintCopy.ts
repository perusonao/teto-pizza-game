/** Hint / reason / near-miss lines (#1176 stage 8). Text moved verbatim from `deductionHint.ts`, `hintSteps.ts`, `scoringV2/index.ts`, `resultNearMiss.ts`. */
export const hintCopy = {
  deduction: {
    category: { sauce: "ソース", cheese: "チーズ", topping: "トッピング" },
    total: "このピザは全部で{total}種類の材料を使うよ",
    family: "まだわかっていない材料に、{label}の仲間があるよ",
    group: "まだわかっていない材料に、{label}の仲間があるよ",
    categoryLine: "まだわかっていない{category}があるよ",
    existence: "まだわかっていない材料があるよ",
  },
  steps: {
    existence: "今の材料で、まだ開発していないメニューが作れそう！",
    key: "{name} を使うピザが作れそう！",
    sauce: "ソースは {name} みたい",
    notTomato: "ソースはトマトじゃないみたい",
    count: "材料は全部で{n}種類。{cheese}",
    withCheese: "チーズを使うみたい",
    noCheese: "チーズは使わないみたい",
    also: "{name} も使うみたい",
  },
  scoring: {
    referenceUnavailable: "この料理はまだ Reference Pizza（お手本データ）がありません。Phase 4A-2時点ではマルゲリータのみ対応しています。",
    noSauceNotApplicable: "このピザはソースを使わないため、ソースは評価しません。",
    noSauceReferenceMismatch: "お手本にソースがないのに、レシピはソースを必要としています（データ不整合のため採点しません）。",
    referenceRecipeMismatch: "お手本が別のレシピのものです（採点しません）。",
    referenceMalformed: "お手本データの形が正しくありません（採点しません）。",
    referenceNotAuthoritative: "お手本が正式なお手本データと一致しません（採点しません）。",
  },
  nearMiss: {
    addOne: "\u{1F90F} おしい！ 材料をあと1つ足すと、何か見つかりそう！",
    removeOne: "\u{1F90F} おしい！ 材料を1つ減らすと、何か見つかりそう！",
    sauceOnly: "\u{1F90F} おしい！ ソースを変えると、何か見つかりそう！",
    close: "\u{1F440} かなり近づいてるよ。少しだけ変えてみよう！",
    farKeyUnused: "\u{1F6D2} 新しく入荷した材料は使ってみた？",
    farGeneric: "\u{1F9EA} 別の組み合わせも試してみよう！",
  },
} as const;
