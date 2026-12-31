/** Hint sheet (#1176 stage 5). Text moved verbatim from `HintSheet.tsx`. */
export const hintSheet = {
  market: {
    title: "🛒 市場に入荷した材料で、新しいピザが作れそう！",
    body: "市場で、新しい材料をチェックしてみよう。",
  },
  refill: {
    title: "📦 材料が足りないみたい。",
    body: "市場で、持っている材料を補充しよう。",
  },
  stageLocked: {
    title: "🔒 今の店の称号では、まだ開発できないレシピが残っているよ。",
    body: "店を昇格して称号を上げると、新しいレシピに挑戦できるよ。",
  },
  develop: {
    title: "🎨 まだ開発できるメニューがあるよ！",
    body: "いろいろな材料の組み合わせで、メニュー開発を試してみよう。",
  },
  complete: {
    title: "🏆 メニュー開発コンプリート！",
    body: "ぜんぶのメニューを開発したよ。好きなピザを作ろう！",
  },
  unavailable: "このピザのヒントは今は出せないよ。作ってためしてみよう！",
  title: "ヒント",
  logOpen: "試作ノートを見る",
  known: "わかっていること：",
  goMarket: "市場へ行く",
} as const;
