/** Steam pot readouts (#1176 stage 5). Text moved verbatim from `logic/steam/steamPot.ts`. */
export const steam = {
  look: {
    closed: "まだ閉じてる",
    ajar: "ちょっと開いた",
    open: "ぱっくり開いた",
    over: "くたっとしぼんだ",
  },
  sound: {
    simmer: "ふつふつ…",
    pop: "ぽん、ぽん",
    crack: "ぱかっ",
    limp: "くたくた…",
  },
} as const;
