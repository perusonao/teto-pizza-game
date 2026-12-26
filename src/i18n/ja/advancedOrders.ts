/** Advanced (memory / no-guide) orders (#1176 stage 5). Text moved verbatim from `state/advancedOrdersView.ts`. */
export const advancedOrders = {
  memory: {
    badge: "上級・見本なし",
    request: "いつものを、見本なしでお願いできる？",
    rule: "上級：見本を一度だけ見て作る",
    cannotView: "記憶注文：この見本は調理中は見られないよ",
    start: "覚えたら始める",
    stowing: "見本はいったんしまっておくね。いまのうちに、よく見て覚えておこう",
    recall: "記憶注文だよ。さっきの見本を思い出してみよう",
    short: "記憶",
    compare: "見本と比べる",
    compareGood: "ちゃんと覚えてたね。見本とよく似てるよ",
    compareClose: "おしいね。もう一度見本を見て、次はいっしょに思い出そう",
  },
  noGuide: {
    badge: "上級・目安なし",
    request: "今日は、焼きの目安なしでお願いできる？",
    rule: "上級：焼きの目安が途中で消える",
    short: "目安なし",
    bakeHint: "ピザの色をよく見て焼き上げよう！",
    bakeStart: "今日は目安なしで焼いてみよう。ピザの色をよく見てね",
    bakeRetry: "焼き加減、むずかしかったね。色が変わるところを見ながら、もう一回やってみよう",
  },
  declineLabel: "普通に作る",
  intro: "お店にも慣れてきたね。これからは、ときどき『上級注文』が来るよ。むずかしかったら、普通に作っても大丈夫だからね",
  bonusHint: "★{minStars} 以上で +{pitz}〜",
  rewardBonus: "＋上級ボーナス {min}〜{max}（★{minStars}以上）",
  kind: {
    memory: "見本なし",
  },
  result: {
    met: "上級（{short}）：達成！ +{bonusPitz} Pitz・評判 +{reputation}",
    notMet: "上級（{short}）：★{minStars} 以上で達成（基本報酬は入りました）",
    breakdownLabel: "上級ボーナス（★{stars}、×{mult}）",
    breakdownValue: "+{bonusPitz} Pitz・評判 +{reputation}",
  },
} as const;
