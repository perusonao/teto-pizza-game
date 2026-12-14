/** Share images (発見カード / 結果画面シェア). The words drawn into the 1080x1440 pictures. */
export const share = {
  gameTitle: "てっちゃんのピザ屋さん",
  discoveryHeading: "新しいピザを発見！",
  hiddenName: "？？？",
  hiddenPizza: "？",
  points: "{n}点",
  /** The share button on the result screen and its preview sheet (PR-2). */
  ui: {
    button: "シェア",
    buttonAria: "この結果のシェア画像を作る",
    titleDiscovery: "発見カード",
    titleResult: "結果のシェア画像",
    spoilerSwitch: "ネタバレなし",
    spoilerNoteDiscovery: "ピザとレシピ名を伏せます",
    spoilerNoteResult: "ピザとレシピ名を伏せて、★と点数は残します",
    previewAlt: "シェア画像のプレビュー",
    making: "画像を作っています…",
    failed: "画像を作れませんでした",
    pizzaMissing: "ピザの絵を写せなかったので、ピザは伏せた形になっています",
    save: "画像を保存",
    saving: "保存しています…",
    saved: "画像を保存しました",
    shared: "画像を渡しました",
    unavailable: "この端末では保存できませんでした",
  },
} as const;
