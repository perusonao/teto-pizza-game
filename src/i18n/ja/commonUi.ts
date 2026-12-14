/** Shared small UI text (#1176 stage 9). Moved verbatim from the changelog, score-breakdown, bake, step-tab, switch and other small components. */
export const commonUi = {
  changelog: {
    title: "更新情報",
    metaSeparator: " ・ ",
  },
  scoreBreakdown: {
    title: "点数の内訳",
    subtitleV2: "各 100 点満点",
    subtitleV3: "配点つき（合計 100 点）",
    detailsLabel: "くわしく",
  },
  openPool: {
    notebook: "\u{1F4D3} これまでの試作は、上の「試作ノートを見る」で見返せるよ。",
    chooseTitle: "\u{1F50E} 研究するピザを選ぼう",
    chooseBody: "ピザ図鑑の「研究中のピザ」から、研究するピザを選ぶと、そのピザのヒントが見られるよ。",
    chooseButton: "\u{1F50E} 研究するピザを選ぶ",
  },
  bake: {
    caption: "緑のゾーンで焼き上げよう！",
    tetoAlt: "てっちゃん",
    takeOut: "取り出す！",
  },
  doughKind: {
    plain: "ふつうの生地",
    other: "ほかの生地",
    groupAria: "生地の種類",
  },
  doughShape: {
    groupAria: "生地の形",
    round: "丸い生地",
    square: "四角い生地",
  },
  makingStep: {
    tabsAria: "ピザづくりの工程",
    completed: "完了",
    bake: "焼く",
  },
  researchPoints: {
    label: "研究ポイント",
    usable: "ピザ図鑑やヒント画面で、ヒントと交換できます",
    owned: "（所持 {balance}）",
  },
  sauceGauge: {
    label: "ソース",
    aria: "ソースの残り",
    capReached: "ピザ全体の上限に達しました",
    capped: "{now}%（ピザ全体の上限あり）",
  },
  saveNotice: {
    openSettings: "設定を開く",
    reload: "再読み込み",
    acknowledge: "了解",
  },
  shelfTabs: {
    majorAria: "材料の大分類",
    familyAria: "具材の分類",
  },
  shopLocked: {
    title: "未入荷の材料",
    summary: "未入荷 {count}種（評判が上がると入荷）",
  },
  attemptLog: {
    retry: "同じ組み合わせを {count} 回作ったよ",
    listSeparator: "、",
    entryTitle: "試作 #{number}",
  },
  weeklyRanking: {
    title: "週間ランキング",
    weekRangeSeparator: "〜",
    rank: "{rank}位",
  },
  dialogue: {
    teto: "てっちゃん",
  },
  modal: {
    close: "閉じる",
  },
  technique: {
    discovered: "新しい調理法を発見！",
    nameOpen: "「",
    nameClose: "」",
  },
} as const;
