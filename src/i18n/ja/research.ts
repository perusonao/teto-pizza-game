/** Research copy (Free Cook research UX / board) (#1176 stage 5). Text moved verbatim from `researchUxCopy.ts` / `researchBoardCopy.ts`. */
export const research = {
  ux: {
    prepareGuidance: "材料を足して試そう。焼くと使った材料の○×がわかるよ",
    prepareGuidanceNoRows: "試作ノートを見て、次に試す材料を考えよう",
    resultNote: "試作結果とノートを見て、次に試す材料を考えてみよう。",
    failedKept: "使った材料の○×は残ったよ",
    logEntry: "📓 試作ノート",
    back: "もどる",
    contextLine: "🔎 研究中 {labelJa}",
  },
  board: {
    title: "📋 これまでにわかったこと",
    note: "これまでの試作で確定して、保存された情報だよ",
    known: "✓ わかっている材料",
    excluded: "✗ 違うとわかった材料",
    unsure: "△ まだ絞り込めない情報",
    total: "材料は全部で{n}種類",
  },
} as const;
