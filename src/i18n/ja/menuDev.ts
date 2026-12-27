/** Menu development target card (#1176 stage 5). Text moved verbatim from `MenuDevTargetCard.tsx`. */
export const menuDev = {
  none: {
    title: "開発できるレシピ：なし",
    hint: "🛒 市場で新しい材料を買おう",
  },
  short: {
    title: "開発できるレシピ：材料不足",
    hint: "📦 市場で材料を補充しよう",
  },
  stageLocked: {
    title: "開発できるレシピ：称号ロック",
    hint: "🔒 店を昇格して称号を上げよう",
  },
  complete: {
    title: "メニュー開発コンプリート！",
    hint: "🏆 自由に試作できます",
  },
  aria: "メニュー開発の目標",
  current: "開発中のレシピ：",
  unselected: "開発中のレシピ：未選択",
  change: "変更",
  knownAria: "わかっていること：{summary}",
  shortBadge: "材料不足（市場で補充しよう）",
  noJudgement: "📦 材料不足のため○×判定なし（市場で補充しよう）",
  hintTip: "💡 「ヒント」で条件をひらけるよ",
  pickFirst: "開発するレシピを選んでから試作しよう",
  hint: "ヒント",
  pick: "開発するレシピを選ぼう",
  backHome: "ホームへ戻る",
  pickNote: "対象を選ぶと、試作後に材料の○×がわかります。",
  research: "{labelJa}を研究する",
  selected: "選択中",
  continue: "続ける",
  develop: "開発する",
  ovenGlow: "釜が光っています",
} as const;
