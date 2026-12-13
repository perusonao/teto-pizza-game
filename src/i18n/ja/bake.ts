/** Bake state labels (#1176 stage 5). Text moved verbatim from `logic/bake.ts`. */
export const bake = {
  underbaked: "生焼け",
  good: "いい焼き加減",
  burnt: "焦げ",
  level: {
    nearUnder: "惜しい（焼き不足）",
    just: "ジャスト",
    nearOver: "惜しい（焼きすぎ）",
  },
} as const;
