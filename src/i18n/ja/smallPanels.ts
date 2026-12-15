/** Small panels and dialogs (#1176 stage 8). Text moved verbatim from `InventoryOverlay`, `MissionShortagePanel`, `RoundSaveNotices`, `ShopSlotPicker`, `WeeklyRewardDialog`, `weeklyRewardLine`. */
export const smallPanels = {
  inventory: {
    title: "在庫",
    owned: "所持 {owned}/{total}種",
    listAria: "材料一覧",
    empty: "まだこのカテゴリの材料を持っていません",
  },
  missionShortage: {
    title: "材料が足りません",
    listAria: "足りない材料",
    itemAria: "{name} 在庫{have} 必要{need}",
    note: "補充はランチラッシュのあとで市場へ",
    skip: "この注文をスキップ",
  },
  roundSave: {
    acknowledge: "確認した",
    discardOpen: "この記録を退避して破棄…",
    cancel: "キャンセル",
    busy: "処理中…",
    close: "閉じる",
  },
  slotPicker: {
    limit: "{scale}：{slots}{unit}まで　",
    chosen: "選択中 {n}/{slots}",
    sort: "おすすめで選ぶ",
    remove: "あと{n}{unit}はずしてね",
    choose: "あと{n}{unit}えらんでね",
    confirm: "この内容で決める",
  },
  weeklyReward: {
    title: "先週のランチラッシュ結果",
    rank: "{rank}位",
    total: "合計",
    note: "Pitz は自動で所持金に入りました。",
    receive: "受け取る",
    lineNone: "{min}点以上で10位以内 → {low}〜{high} Pitz",
    lineBelowMin: "{min}点以上で報酬の対象になります",
    lineInTop: "いま {rank}位 → {pitz} Pitz（週末に確定）",
    lineOutsideNoTenth: "いま圏外",
    lineOutside: "いま圏外。10位まであと{needed}点（{reward} Pitz）",
  },
} as const;
