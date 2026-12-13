/** Leave-HOME confirmation dialog (#1176 stage 5). Text moved verbatim from `LeaveHomeConfirmDialog.tsx`. */
export const leaveHome = {
  abort: {
    title: "ピザ作りを中断してホームに戻りますか？",
    body: "作りかけのピザは失われます。",
  },
  bake: {
    title: "ホームに戻りますか？",
    body: "焼き上がったピザは、いまの状態でそのまま完成としてピザ図鑑に登録されます（残りの工程は行われません）。",
  },
  continue: "続ける",
  leave: "ホームに戻る",
} as const;
