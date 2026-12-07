import type { DialogueLine } from "./dialogue";

export interface LunchRushDialoguePair {
  readonly id: string;
  readonly customer: DialogueLine;
  readonly teto: DialogueLine;
}

/**
 * Lunch Rush start-screen banter between Yui and Teto (Issue #1070 / PR #1071, Owner decision 2026-12-07).
 * One pair is selected at random each time the Lunch Rush start screen opens.
 * Copy is Owner-authored verbatim -- do not rephrase.
 */
export const LUNCH_RUSH_DIALOGUE_PAIRS: readonly LunchRushDialoguePair[] = [
  {
    id: "lunch-rush.intro.1",
    customer: { speaker: "yui", id: "lunch-rush.intro.1.yui", textJa: "わあ、もう行列ができてるよ！" },
    teto: { speaker: "teto", id: "lunch-rush.intro.1.teto", textJa: "ありがとう。みんなの分、ていねいに焼くね" },
  },
  {
    id: "lunch-rush.intro.2",
    customer: { speaker: "yui", id: "lunch-rush.intro.2.yui", textJa: "てっちゃん、今日もがんばって！" },
    teto: { speaker: "teto", id: "lunch-rush.intro.2.teto", textJa: "ありがとう！ おいしいピザをたくさん焼くね" },
  },
  {
    id: "lunch-rush.intro.3",
    customer: { speaker: "yui", id: "lunch-rush.intro.3.yui", textJa: "今日のピザも楽しみにしてたんだ" },
    teto: { speaker: "teto", id: "lunch-rush.intro.3.teto", textJa: "うれしいな。焼きたてを届けるね" },
  },
] as const;

/** Picks one of the 3 Yui/Teto banter pairs uniformly at random. */
export function pickLunchRushDialoguePair(random: () => number = Math.random): LunchRushDialoguePair {
  const raw = random();
  const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999999) : 0;
  const index = Math.floor(clamped * LUNCH_RUSH_DIALOGUE_PAIRS.length);
  return LUNCH_RUSH_DIALOGUE_PAIRS[index];
}
