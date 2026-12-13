/** Reference popover and dough gauge text (#1176 stage 10). Moved verbatim from `ReferencePreview`, `Dough2Gauge` and `buildPieceCountLabels`. */
export const referencePreview = {
  button: "見本",
  panelAria: "{name}の見本",
  heading: "見本",
  sauceFallback: "ソース",
  captionSauce: "{sauce}をまんべんなく塗って、",
  captionTail: "を見本に近く置こう。",
  pieceJoin: "と",
  pieceCount: "{name}{n}個",
  sauceAmount: "ソース量の目安",
  sauceSpread: "塗り広げの目安",
  gauge: {
    corners: "四すみ",
    coverage: "広がり",
    size: "大きさ",
    roundness: "丸さ",
    improved: "よくなった",
  },
} as const;
