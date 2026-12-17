/** Rank-up (store expansion) view copy (#1176 stage 5). Text moved verbatim from `state/rankUpView.ts`. */
export const rankUp = {
  separator: "・",
  keyPizzas: "キーピザ：{names}（{current}/{target}）",
  dinner: {
    label: "特別注文をクリア",
    count: "{current}/{target} 種類",
  },
  served: {
    label: "提供したピザの種類",
    count: "{current}/{target} 種",
  },
  lunch: {
    label: "ランチラッシュ 1回で",
    count: "{current}/{target} 枚",
  },
  regulars: {
    labelFamiliar: "顔なじみの常連",
    labelRegular: "常連のお客さん",
    count: "{current}/{target} 人",
  },
  top: "最高ランク {rank}",
  button: "{title}に昇格する（拡張費 {fee} Pitz）",
  feeShort: "拡張費 {fee} Pitz（あと {short} Pitz）",
  next: "次は {rank}",
  confirm: "拡張費 {fee} Pitz を払って、{title}に昇格しますか？",
  topTitle: "最高ランク {title}",
  untilReputation: "{title}の評判まで あと {remaining}",
  conditionsLeft: "{title}の条件 あと {left} つ（ホームで確認）",
  promotableAtHome: "ホームで{title}に昇格できます",
  promotable: "🎉 {title}に昇格できます！ ホームで拡張しよう（拡張費 {fee} Pitz）",
  reputationReached: "⭐ 評判が{title}の目安に届きました（のこりの条件 {left} つ・ホームで確認）",
} as const;
