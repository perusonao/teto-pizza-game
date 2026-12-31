/**
 * Issue #1437 (Item 4): derives a prominent short craftsman title paired with the pizza's score
 * on the result screen. Pure display mapping; never alters stars, score, or shop rank.
 */
export function pizzaResultTitleJa(stars: number, total: number): string {
  const safeTotal = Number.isFinite(total) ? total : 0;
  if (safeTotal >= 95 && stars >= 5) return "伝説の匠";
  if (stars >= 5 || safeTotal >= 90) return "ピザの達人";
  if (stars >= 4 || safeTotal >= 75) return "凄腕職人";
  if (stars >= 3 || safeTotal >= 60) return "一人前";
  if (stars >= 2 || safeTotal >= 40) return "見習い職人";
  return "かけだし";
}
